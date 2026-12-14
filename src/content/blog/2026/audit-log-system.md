---
title: 审计日志：异步、脱敏、按敏感度记账
description: 后台操作明明成功了，审计表里怎么偶尔少一条记录？从一个被取消的 context 说起。
tags:
  - 安全
  - 后端
  - 审计
category: 技术
hero: ./audit-log-hero.jpg
heroCopyright: Photo on <a href="https://unsplash.com/photos/hpjSkU2UYSU?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-05-06 21:59:54
---

我们给业务后台加了一套操作日志，碰到过一个挺奇怪的问题。后台的操作明明已经成功了，审计表里却偶尔找不到相应的记录。

单独调写日志的接口没问题，业务接口也没报错。后来发现，恰恰是因为业务接口已经返回了，才有可能写不进去。

先说一下为什么要单独做这个功能。一般后台里都有权限管理，哪个人可以删用户，哪个人可以导出数据，查一下角色配置就知道了。可是问「上周五下午到底是谁把这批数据导出去的」，现在有多少人拥有导出权限，跟当时是谁做的，关系就不大了。甚至那个人今天已经离职了，账号都查不到了。

再比如用户说自己的账号被停用了，查业务表，能看到的只有当前状态。是管理员停的，还是某个自动规则停的？停用之前有没有先恢复过一次？这些问题要是得靠几个开发同事分别去翻各自的程序日志，等人都找齐了，日志说不定已经清理掉了。

操作审计也经常是做安全检查和合规检查时要看的内容。具体到一个系统要记到什么程度、保留多长时间、谁能查，我们得先弄清楚适用的要求。下面讲的是我们当时做的业务后台，有些地方允许偶尔漏记。这一点尤其需要讲清楚，免得拿它去满足一条都不能少的要求。

## 请求已经结束了

我们有好几个业务服务。假如想查一下某个管理员过去一周做过哪些操作，显然不希望先弄清楚他用过哪些系统，再去各个库里分别查一次。所以日志都放在一起，各个服务通过 HTTP 调用同一个审计服务。

```text
业务服务 A / B / C
        │  异步 HTTP（或以后 MQ）
        ▼
   统一审计服务（user-service 一类承载）
        │
        ▼
   audit_logs 表
        ▲
        │  查询 API
   管理后台 / 合规导出
```

如果各个业务服务在自己的库里各建一张表，写入就很方便，甚至可以跟业务放在同一个事务里。只是查的时候有点麻烦。比如一次导出，先要查权限服务里这个人是什么时候被提成管理员的，再查业务系统里他导出了什么，最后还得按时间把两边的操作排到一起。

| 想查什么 | 分散保存 | 集中保存 |
| --- | --- | --- |
| 一笔订单最近改过什么 | 查订单库 | 按对象类型和编号查 |
| 某个管理员上周做过什么 | 问每个服务，再汇总 | 按操作人和时间筛选 |
| 一个离职账号后来是否还有操作 | 得保证所有系统都查到了 | 得保证所有系统的记录都送到了 |
| 新增一类操作 | 各自决定字段和存多久 | 得先约定公共字段，归档也可以一起做 |

最后我们把查询放在了一处。上面第三行里那两个「都」其实很难保证，开头碰到的就是后一个问题。

这样做有个麻烦。比如删掉一个用户，本来数据库里删掉就可以返回了，现在还要等另一个服务把日志记下来。万一写日志超时，用户已经删掉了，难道要告诉操作的人删除失败了，请再试一次吗？

所以我们当时的做法是，业务操作成功以后，另起一个 goroutine 去记日志，接口就可以返回了。出问题的代码简化一下，大概是这样。

```go
go func() {
  _ = auditService.CreateAuditLog(ctx, log)
}()
```

这里的 `ctx` 是从请求里一路传下来的。请求结束，中间件把这个 context 取消了，恰好这时候发往审计服务的请求还没完成，也就跟着取消了。难怪有时候有记录，有时候没有。

我们把操作人、对象和要记录的数据在请求结束前取出来，写日志的时候单独用一个 context。比如可以给这次写入单独设个超时时间。

```go
go func() {
  ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
  defer cancel()
  if err := auditService.CreateAuditLog(ctx, log); err != nil {
    reportAuditError(err)
  }
}()
```

这么改解决了刚才那个问题，可是如果服务更新，进程刚好在这儿退出了呢？还是会丢。这是我们当时为了不影响正常操作做的取舍。假如某类操作要求一定能查到记录，我会把待发送的事件和业务变更写进同一个数据库事务，再由后台任务负责投递和重试（也就是 outbox）。审计服务还要能认出重复投递的同一个事件。

换成消息队列以后，这个区别仍然存在。比如数据库已经提交，程序还没来得及把消息交给队列，进程就退出了。队列里压根儿没有这条消息，重放多少遍也没有用。把待发送事件跟业务一起存下来，是为了让后面的人知道还有一件事没做完。

有了待发送记录，还得看最老的一条等了多久。用户操作是十点发生的，审计服务十一点恢复，记录十一点才送到。按入库时间查十点到十点半，就又会以为这半个小时什么都没发生。要支持这种补发，事件发生时间和接收时间最好各留一份。

## 记到什么程度

假如我在日志里查到，张三昨天上午十点修改了用户 123 的资料。这条记录有没有用？如果我要查的是谁把这个用户从普通管理员改成了超级管理员，就还得知道张三到底改了什么。说不定他只是帮忙换了个头像。

于是很容易想到，把每次修改前后的数据都存一份。可是用户改了一次密码，审计库里就得多出两份密码吗？再比如查了一页用户列表，要不要把这一页几十个人的资料也存一遍？

我们把操作分成两类。普通查询和一般的资料修改，记下什么人、什么时间、对哪个对象做了什么。删除用户、修改权限、启停账号、调整积分等操作，另外记下修改前后的数据或者差异。下面是当时用的 [Thrift 定义](/2026/thrift-idl-type-safety)的节选。

```thrift
namespace go audit
namespace js audit

struct AuditLog {
  1: required i64 id
  2: required i64 adminId
  3: required string adminUsername
  4: required string operationType  // CREATE/UPDATE/DELETE/APPROVE/REJECT
  5: required string targetType     // AdminUser/User/Order/Product …
  6: required i64 targetId
  7: optional string dataBefore     // 操作前（JSON）
  8: optional string dataAfter      // 操作后（JSON）
  9: required string sensitivityLevel  // SENSITIVE/REGULAR
  10: optional string ipAddress
  11: optional string userAgent
  12: required i64 createdAt
}

service AuditService {
  CreateAuditLogResponse createAuditLog(1: CreateAuditLogRequest req)
  QueryAuditLogsResponse queryAuditLogs(1: QueryAuditLogsRequest req)
}
```

`targetType` 和 `targetId` 要一起看，用户 123 和订单 123 是两回事。前者用了字符串，各个业务加新对象的时候不用先来改这个接口。代价是大家得约好同一种对象叫什么，否则 `User` 和 `user` 就可能被当成两类。

密码要在写入前去掉，手机号只保留前面三位和后面四位，证件号、银行卡号也各有各的处理规则。前端显示的时候再做一遍脱敏。不过如果原始数据已经进了审计库，光把页面上的几个数字换成星号，查库的人仍然看得见。

| 内容 | 入库前的处理 | 详情里能看到的内容 |
| --- | --- | --- |
| 密码 | 不保留值 | `[REDACTED]` |
| 手机号 | 留前三后四 | `138****5678` |
| 证件号 | 留前三后四 | `110***********1234` |
| 银行卡号 | 留前四后四 | `6222********1234` |

比如下面这个函数只处理已经规范成十一位数字的手机号。要是遇到带区号、空格，甚至根本就不符合预期的值，宁可整段隐去，也不按固定位置去切。

```go
var phonePattern = regexp.MustCompile("^[0-9]{11}$")

func MaskPhone(phone string) string {
  if !phonePattern.MatchString(phone) {
    return "[REDACTED]"
  }
  return phone[:3] + "****" + phone[7:]
}
```

比起把整份用户资料转成 JSON 再找出里面所有敏感字段，我更愿意在记录操作时把需要的字段挑出来。比如改角色只用得到管理员 id、原来的角色和新角色，根本没必要让密码字段有机会走到序列化那一步。

还有个小问题，假如用户换了个手机号，恰好两次被遮掉的都是中间四位，脱敏以后看起来就完全一样。所以需要知道这个字段是否改过，可以在脱敏之前比较，留下「手机号已变更」这个事实就够了。

## 怎么查

```sql
CREATE TABLE `audit_logs` (
  `id` BIGINT PRIMARY KEY AUTO_INCREMENT,
  `admin_id` BIGINT NOT NULL,
  `admin_username` VARCHAR(128) NOT NULL,
  `operation_type` VARCHAR(128) NOT NULL,
  `target_type` VARCHAR(128) NOT NULL,
  `target_id` BIGINT NOT NULL,
  `data_before` TEXT,
  `data_after` TEXT,
  `sensitivity_level` VARCHAR(32) NOT NULL,
  `ip_address` VARCHAR(64),
  `user_agent` VARCHAR(512),
  `created_at` DATETIME(3) NOT NULL,

  INDEX `idx_admin_id` (`admin_id`),
  INDEX `idx_operation_type` (`operation_type`),
  INDEX `idx_target` (`target_type`, `target_id`),
  INDEX `idx_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

查一个用户的修改历史，用 `target_type` 和 `target_id` 的联合索引。查某个人做过的操作，按 `admin_id` 找。有人只看一个时间段，有人要看最近的删除记录，所以时间和操作类型也各建了索引。如果经常查的是某个管理员最近几天的操作，还可以结合慢查询和执行计划，看看是否值得再建一个 `(admin_id, created_at)` 的索引。

列表上根本看不到改动前后的内容，所以查列表的时候我会把那两个 TEXT 字段去掉，点开某一条再查。下面省略了分页和其他筛选条件。

```go
// 列表：不加载大字段
func QueryAuditLogs(req *QueryRequest) ([]*AuditLog, error) {
  var logs []*AuditLog
  err := db.Select(
    "id, admin_id, admin_username, operation_type, target_type, target_id, sensitivity_level, created_at",
  ).
    Where("created_at >= ?", req.StartTime).
    Find(&logs).Error
  return logs, err
}

// 详情：再取全文
func GetAuditLogDetail(id int64) (*AuditLog, error) {
  var log AuditLog
  err := db.First(&log, id).Error
  return &log, err
}
```

## 改了什么

把两份 JSON 转成 map，两边的 key 合起来逐个比较，才不会漏掉新增和删除的字段。下面是一次比较的结果。

```json
{
  "role": {
    "before": "ADMIN",
    "after": "SUPER_ADMIN"
  },
  "status": {
    "before": 0,
    "after": 1
  },
  "updated_at": {
    "before": "2024-05-01T10:00:00Z",
    "after": "2024-05-06T15:30:00Z"
  }
}
```

大致的实现如下。为了容易看，下面只比较第一层，嵌套对象交给 `isEqual`。如果还要区分「字段删掉」和「值改成空」，就得把两个 exists 也留下来。

```go
func (s *AuditService) GenerateDataDiff(before, after interface{}) (string, error) {
  beforeMap, err := toMap(before)
  if err != nil { return "", err }
  afterMap, err := toMap(after)
  if err != nil { return "", err }

  allKeys := make(map[string]bool)
  for k := range beforeMap {
    allKeys[k] = true
  }
  for k := range afterMap {
    allKeys[k] = true
  }

  diff := make(map[string]interface{})
  for key := range allKeys {
    beforeVal, beforeExists := beforeMap[key]
    afterVal, afterExists := afterMap[key]

    if beforeExists && !afterExists {
      diff[key] = map[string]interface{}{"before": beforeVal, "after": nil}
      continue
    }
    if !beforeExists && afterExists {
      diff[key] = map[string]interface{}{"before": nil, "after": afterVal}
      continue
    }
    if beforeExists && afterExists && !isEqual(beforeVal, afterVal) {
      diff[key] = map[string]interface{}{"before": beforeVal, "after": afterVal}
    }
  }

  b, err := json.Marshal(diff)
  return string(b), err
}
```

有一段时间，几乎每条修改记录里都能看到 `updated_at`。这个字段是自动更新的，每改一次都要变，而操作时间列表里已经有了。后来再看这种对比，我倒希望它干脆不要出现。

类似的还有，时间精确到秒还是毫秒，字段没传跟传了 `null` 算不算一样，嵌套对象里只改了一个值要显示多少内容。这些事得看字段本身的含义。展示的时候我们用左右对照的方式，字段多的时候可以只看改动的几行。

```tsx
import ReactDiffViewer from 'react-diff-viewer-continued';

function DataDiffComponent({ dataBefore, dataAfter }: Props) {
  const before = JSON.parse(dataBefore || '{}');
  const after = JSON.parse(dataAfter || '{}');

  const maskedBefore = maskSensitiveFields(before);
  const maskedAfter = maskSensitiveFields(after);

  const beforeText = JSON.stringify(maskedBefore, null, 2);
  const afterText = JSON.stringify(maskedAfter, null, 2);

  return (
    <ReactDiffViewer
      oldValue={beforeText}
      newValue={afterText}
      splitView={true}
      showDiffOnly={false}
      useDarkTheme={false}
    />
  );
}
```

比如把下面两行改动放在详情页上，看到角色的变化就知道大概出了什么事。字段再多些，可以把上面的 `showDiffOnly` 改成 true。展示变更前后的完整对象和只保存差异，是两种存法，后者得先把差异里的 before、after 分别取出来。

```text
  "id": 123,
  "username": "zhangsan",
- "role": "ADMIN",
+ "role": "SUPER_ADMIN",
- "status": 0,
+ "status": 1,
  "email": "zhangsan@example.com"
```

还有一点，比较时最好让两边按同一个字段顺序输出。JSON 对象里的键交换一下位置，业务数据并没有变，纯文本的对比工具却可能标出一整片红绿。比如权限列表也有类似的问题。如果顺序本身有意义，就得保留。只要表示拥有哪几项权限，比较前可以先按权限编号排一下序。

## 能撤销吗

既然改之前的数据都有了，在详情页上加个「撤销」按钮似乎也很方便。可是张三上午把用户提成了超级管理员，李四下午又把这个账号停用了。现在要撤销张三的操作，直接把上午那份数据写回去，连李四下午做的事情也一起撤销了。何况还有些字段早就脱敏了，根本还原不了。

所以真要支持撤销，我会让它走一次新的业务操作，核对当前状态，重新检查权限，这次操作本身也要记下来。

我们当时做到的是事后能查、能比较。历史记录还得手工清理，没有自动归档，也没有实时告警和导出。再往后做，我会优先考虑批量删除和权限提升的提醒。一个普通管理员刚被改成了超级管理员，过一个星期才有人想起来查，跟当时就有人知道，差别还是挺大的。

这里还有种比修改更难撤销的操作，导出。事后可以收回下载链接，却没办法从日志里知道对方已经把文件另存了几份。真要调查，至少得知道导出的范围、字段、行数、任务编号和最终结果。单看一条「张三查询了用户列表」，无从判断是看了第一页，还是把整个列表都取走了。

所以我会把申请导出、文件生成和实际下载分开记。文件生成失败了，跟成功生成却没人下载，用同一个「导出成功」来表示都有问题。这里也能看出前面那张表的局限，它记了操作类型，却没有单独的任务编号和操作结果。要回答上面的问题，得把记录的内容一起补上，光加一个筛选项没用。

## 如果接着做

我把后面几件事也记在这里，免得跟前面已经做完的混在一起。

### 告警发给谁

| 要留意的操作 | 可以先试的条件 | 收到提醒的人还需要什么 |
| --- | --- | --- |
| 批量删除 | 同一个人五分钟内删了超过约定数量的对象 | 对象清单、操作时间和对应的工单 |
| 提升权限 | 普通管理员变成超级管理员 | 谁替谁改的，有没有审批记录 |
| 异常时段 | 凌晨两点到六点发生敏感操作 | 值班安排和当晚有没有计划内的发布 |
| 来源变化 | 跟平时办公网络不一样 | 账号、时间，以及是否有出差或远程办公的情况 |

比如运营本来就有个批量下架功能，一次勾两百条，发两百封邮件大概只会让人把提醒关掉。保留每一个对象的操作记录，提醒的时候按一次任务合到一起，点开还能查明细，可能要好一些。至于多少条算多，得先看看平时的操作量。

假如以后把异步 HTTP 换成消息队列，告警规则也可以直接订阅同一份事件。不过要先想清楚，队列积压后一次补来三百条删除记录，是刚刚五分钟删了三百条，还是上个星期陆续删了三百条？这里仍然得按操作发生的时间统计，还要按事件编号去重。否则刚把积压处理完，值班同事又会以为出了第二次事故。

### 归档

假定业务上大部分查询都在三个月以内，可以先把这部分留在主表，三个月到一年的放历史表，再早的按月放到对象存储。这里的三个月和一年只是举例，过了这个时间是换个地方存，跟允许删除还差一层。

我会先按一个固定的截止时间和一段 id 试着复制。下面假设归档表和主表结构相同，保留原来的主键。

```sql
INSERT INTO audit_logs_archive
SELECT * FROM audit_logs
WHERE created_at < :cutoff AND id BETWEEN :start_id AND :end_id;

SELECT COUNT(*) AS missing
FROM audit_logs a
LEFT JOIN audit_logs_archive b ON a.id = b.id
WHERE a.created_at < :cutoff AND a.id BETWEEN :start_id AND :end_id
  AND b.id IS NULL;
```

先试算有多少行，复制后核对主键、行数和内容，再试一下从后台查跨月的数据。确认历史记录能读、备份能恢复，才考虑分批清理已经核对过的那一批。归档做到一半停下来，下次要能知道上次完成到了哪儿。

### 导出

页面上已经能筛选时间、操作人、操作类型和对象，导出就应该沿用同一组查询条件。前端这一段倒很简单，下面拿 CSV 举例。

```ts
async function exportAuditLogs(filters: QueryFilters) {
  const response = await api.audit.exportAuditLogs({
    ...filters,
    format: 'csv', // csv | json | pdf
  });
  const blob = new Blob([response.data], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `audit-logs-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
```

给人用表格看可以用 CSV，要交给程序处理可以用 JSON，需要固定版式的再生成 PDF。更麻烦的是谁可以导出多少条，能不能看详情，导出的字段是不是也经过了脱敏。最后还有一件容易忘掉的事，某人导出了过去一个月所有管理员的操作记录，这件事本身也该在日志里查得到。
