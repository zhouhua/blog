---
title: 版本表 + 顺序脚本的数据库迁移
description: 一条 ALTER TABLE 已经执行成功，版本号却没记下来。下一次部署时，这个脚本该不该再跑一遍？
tags:
  - 数据库
  - 迁移
  - DevOps
category: 技术
hero: ./db-migration-hero.jpg
heroCopyright: Photo on <a href="https://unsplash.com/photos/iar-afB0QQw?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash">Unsplash</a>
type: post
date: 2026-05-10 23:06:02
---

给用户表加个 email 字段。脚本执行完了，数据库里也确实多了这么一列，恰好在往版本表里写记录的时候，进程退出了。

下一次部署，翻了一下版本表，发现加 email 的脚本还没执行，于是又执行了一遍，报错，字段已经存在。

似乎也很好解决，手工往版本表里补一条记录就可以了。可是打开脚本一看，后面还有一句给 email 加索引的 SQL。刚才退出的时候，这一句执行了没有？

## 版本号记录的是什么

用 SQL 文件做数据库迁移，最简单的办法是给文件编个号，再在每个数据库里放一张表，记一下这个库已经成功执行过哪些文件。

```text
migrations/
  V001__init.sql
  V002__add_orders.sql
  V003__orders_status_index.sql

库内：schema_version / flyway_schema_history / …
  version | success | checksum | applied_at
```

比如开发库已经执行到 V003，测试库还在 V001，拿同一份代码去部署，开发库什么都不用做，测试库把后面两个文件按顺序执行一下。新同事刚建了一个空库，就从头跑一遍。

我喜欢用这个例子来判断一个迁移脚本能不能改。假如 V002 已经在开发库执行过了，后来发现字段长度不够，顺手把 V002 里的 32 改成 64。测试库和新同事的数据库里这个字段都是 64，开发库却还是 32。三个库的版本表拿出来一看，倒都是 V003。

所以已经在共享环境执行过的脚本，发现写错了就再加一个 V004。版本表里多存一份文件的校验值，也能在下次执行之前发现有人改过老文件。

```sql
CREATE TABLE schema_version (
  version      VARCHAR(64)  NOT NULL PRIMARY KEY,
  description  VARCHAR(255) NULL,
  checksum     VARCHAR(64)  NULL,
  script_name  VARCHAR(255) NOT NULL,
  applied_at   DATETIME(3)  NOT NULL,
  success      TINYINT(1)   NOT NULL DEFAULT 1,
  execution_ms INT          NULL
);
```

不过校验值对得上，也只能说明文件没改过。有人直接连到数据库上加过一列，或者开头那个进程退出时只做了一半，光看文件是看不出来的。

## 版本表和实际结构对不上

我不太愿意在每次启动时都拿现在的表结构跟代码里的模型做一次比较，自动生成 ALTER。比如从 `name` 改成 `nickname`，光看两份结构，怎么知道我是想改个名字，还是要去掉真名，另外增加一个允许用户自己填的昵称？这两种需求，最后的列名一模一样，老数据该怎么办却正好相反。

所以正常情况下，让迁移器按版本表决定接下来做什么。出了问题，再拿实际结构和执行记录对一下。

| 版本表 | 实际看到的情况 | 先弄清楚什么 |
| --- | --- | --- |
| 没有这一版 | 列和索引都没有 | 是全新的库，还是从旧备份恢复的 |
| 没有这一版 | 有列没索引 | 是上次执行了一半，还是有人手工加过列 |
| 显示成功 | 列的定义不对 | 看文件的 checksum，再查有没有绕过迁移器的变更 |
| 标记失败 | 结构已经齐了 | 有没有回填数据、建约束等没做完的事 |

比如从昨天的备份恢复一个环境，版本表也跟着退回昨天，按顺序把缺少的几个文件跑完就行了。可是如果只恢复了某张业务表，版本表还停在今天，就得另外补上这张表从昨天到今天的变更。直接把整个库的版本号往回拨，倒会让其他几十张表也跟着再跑一遍。

## 再执行一次

如果数据库支持把这次的 DDL 和写版本号放进同一个事务，事情就简单多了。可是 MySQL 的不少 DDL 会隐式提交，第一句已经生效，第二句失败，不能指望一个 rollback 就把第一句也撤销了。

以 MySQL 为例，可以在加字段之前先查一下 `information_schema`。下面前半段演示加列，后半段假定已经另建了 `email_normalized` 列，演示怎么限定回填的范围。

```sql
-- 示意：MySQL 上用元数据守卫
SET @exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND COLUMN_NAME = 'email'
);
SET @sql := IF(@exists = 0,
  'ALTER TABLE users ADD COLUMN email VARCHAR(255) NULL',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- CREATE INDEX：索引不存在才建
-- DROP：对象存在才丢
-- 数据回填：用 WHERE 收窄，避免重复破坏
UPDATE users
SET email_normalized = LOWER(email)
WHERE email IS NOT NULL
  AND (email_normalized IS NULL OR email_normalized <> LOWER(email));
```

这段判断只看了列名。假如预发库里有人手工加过一个 `VARCHAR(32)` 的 email，脚本会跳过去，跟想要的 `VARCHAR(255)` 还是有差别。所以碰到执行了一半的迁移，我会先用 `SHOW CREATE TABLE` 看一下列的定义和索引，缺的补上，不符合预期的单独处理，最后再核对版本记录。拿不准前面做过什么，宁可先停下来。

还有个更容易被忽略的例子。把所有用户的余额增加 10 元，执行两次跟执行一次，表结构完全一样，结果却差了很多。这一类数据迁移得有办法识别哪些记录已经处理过，不能靠外面包一层「失败重试」解决。

## 谁来执行

应用启动的时候顺便做一下迁移挺方便的，直到一次启动了好几个实例。它们查版本表的时候都没看到 V004，于是都去执行 V004。给版本号加唯一索引，最多只能保证最后写进去一条记录，前面的 SQL 可能已经跑了好几遍。

```text
lock(migration)                    -- 防多实例并发
for each file in sorted(migrations):
  if version in schema_version and success: continue
  if version in schema_version and not success: abort or retry per policy
  begin / run script (幂等)
  insert schema_version(... success=1)
unlock
```

所以锁得在查版本表之前拿到，失败时也要释放。可以用数据库提供的锁，或者让发布流程里只有一个任务负责迁移，应用自己不跑。无论在本地、CI 还是生产环境，扫描目录、校验文件和记版本号的逻辑都用同一份。测试用的种子数据另外放。

还有一种冲突，两个分支都从 V003 开始做，各自加了一份 V004，单独跑的时候一点问题都没有。合并时文件名后半截的描述不同，Git 也不会提醒。扫描目录的时候就得看版本号有没有重复。要是两份脚本已经分别在不同的共享环境跑过，光改一个文件名就不够了，还得核对哪些库已经做过哪一次修改。

有了正式的发布任务，还要看看灌种子数据、临时修复和恢复备份这些入口有没有另写一份执行逻辑。只要其中有一处绕过了锁和版本校验，平时测得再仔细，也可能在恢复数据的时候出问题。

如果只是加几列、建几个索引，这么做已经够用了。需要经常接管老库、管理多个环境、核对谁在什么时候执行过什么脚本，可以看看 Flyway 和 Liquibase。前者跟上面一份 SQL 一个版本的做法很接近，后者可以把变更集和执行前提一起描述出来。

| 需要做的事情 | 自己写一个执行器 | 用现成的迁移工具 |
| --- | --- | --- |
| 从空库开始 | 扫描排序后的 SQL，成功后登记 | 按版本或变更集执行 |
| 接手已经有数据的库 | 导出并核对一份起始结构，约定从哪一版开始 | 根据工具提供的 baseline 等机制登记起点 |
| 检查旧文件是否变了 | 自己存校验值并比较 | 在发布前执行相应的校验 |
| 一次执行失败 | 查清哪些语句已经生效，再按约定修复 | 工具可以协助修复记录，实际数据仍要核对 |
| 多个实例同时启动 | 自己管锁和异常退出 | 了解工具用的锁和等待策略 |

我会在 CI 里留两种测试库，一个从空库开始，一个从上个版本已经有数据的库开始。两边都跑到最新版，再比较列、索引、约束和几条特意准备的老数据。只跑第一种，最容易漏掉的就是「以前已经有人填过这个字段」。

比如第一次接手一个已经跑了两年的库，选哪一版作为起点，得先确认生产和预发的结构到底差在哪儿。直接把版本表填到最新，迁移器下次当然什么都不做，这可不能说明两个环境已经一致。我的习惯是先让起始脚本能在空库建出同样的结构，再给核对过的老库登记起点。以后加的变更，两边才有条件从同一个地方往下走。

## 五千万条数据

不过假如 users 表里已经有五千万条数据，我不会把加列、回填和改成非空都放进这一次部署。先加一列允许为空的字段，让新代码开始写，旧数据分批补，记住进度，中断了可以接着来。等旧代码不再写入空值，存量也核对完了，才去加约束。

这时候版本表能告诉我 email 这一列是哪次加的。至于五千万条数据还剩多少没填，那得去看回填任务的进度了。
