package audit

import (
	"context"
	"errors"
	"testing"
	"time"
)

// 用 channel 控制取消和写入的先后顺序，不依赖 goroutine 的调度时机。
func TestRequestLifetime(t *testing.T) {
	for _, detached := range []bool{false, true} {
		request, cancelRequest := context.WithCancel(context.Background())
		start := make(chan struct{})
		done := make(chan error, 1)
		go func() {
			ctx := request
			if detached {
				var cancel context.CancelFunc
				ctx, cancel = context.WithTimeout(context.Background(), 3*time.Second)
				defer cancel()
			}
			<-start
			// 模拟一个开始前先检查 ctx 的写入函数。
			done <- ctx.Err()
		}()
		cancelRequest()
		close(start)
		err := <-done
		t.Logf("detached=%v, write start: %v", detached, err)
		if detached && err != nil || !detached && !errors.Is(err, context.Canceled) {
			t.Fatal("unexpected context state")
		}
	}
}

// 模拟接收端的两种返回时机。写入结果由测试指定。
func TestAcknowledgement(t *testing.T) {
	for _, early := range []bool{true, false} {
		write := make(chan error)
		returned := make(chan error, 1)
		finished := make(chan error, 1)
		go func() {
			if early {
				go func() { finished <- (<-write) }()
				returned <- nil
				return
			}
			err := <-write
			finished <- err
			returned <- err
		}()
		var response error
		if early {
			response = <-returned
		}
		writeErr := errors.New("insert failed")
		write <- writeErr
		if !early {
			response = <-returned
		}
		dbErr := <-finished
		t.Logf("early=%v, response=%v, write=%v", early, response, dbErr)
		if dbErr != writeErr || (early && response != nil) || (!early && response != writeErr) {
			t.Fatal("unexpected acknowledgement")
		}
	}
}
