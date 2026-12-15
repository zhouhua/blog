# 审计日志的三个实现细节

[文章](https://zhouhua.site/2026/audit-log-system)里的几个小实验。只用 Go 标准库，使用 Go 1.21 或更高版本，无需数据库或 HTTP 服务。

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/zhouhua/blog.git
cd blog
git sparse-checkout set public/examples/audit-log
cd public/examples/audit-log
go test -v -timeout 10s snapshot.go snapshot_test.go audit_test.go
```

## 1. 修改前的记录会跟着变吗？

[snapshot.go](./snapshot.go) 只复制账号 ID、名字和角色 ID。业务对象里还有另一个字段，测试会检查它的值没有出现在序列化结果里。

[角色测试](./snapshot_test.go)把原切片第一个元素从 5 改成 8。只复制结构体而不复制切片，修改前的快照也可能跟着变。角色按集合比较，只调换顺序、重复分配同一个角色都不算新增权限。

| 之前 | 之后 | 新增 | 移除 |
| --- | --- | --- | --- |
| 5、2 | 8、2 | 8 | 5 |
| 5、2 | 2、5、5 | 无 | 无 |
| 5、2 | 空数组 | 无 | 2、5 |

## 2. 请求结束时，异步写入能否继续？

[运行时序测试](./audit_test.go)用 channel 控制执行顺序。`TestRequestLifetime` 先取消原请求，再让模拟的写入函数检查 `ctx.Err()`。沿用请求上下文时得到 `context canceled`，独立的上下文在自己的超时到达前仍然有效。

## 3. 调用方何时收到成功响应？

`TestAcknowledgement` 让底层写入固定返回错误。第一种处理先确认接收，再写入，调用方得到成功。第二种处理等写入完成再答复，调用方得到写入错误。

这里用 channel 模拟接收和写入的边界，便于控制先后顺序。文章里的 HTTP 响应来自另一次使用原项目 handler 的本地测试，内部服务代码没有放在这个目录里。
