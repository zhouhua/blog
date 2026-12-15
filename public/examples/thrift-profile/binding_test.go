package main

import (
	"context"
	"encoding/json"
	"os"
	"strings"
	"testing"

	"example.com/profile/biz/model/profile"
	"github.com/cloudwego/hertz/pkg/app"
	"github.com/cloudwego/hertz/pkg/app/server"
	"github.com/cloudwego/hertz/pkg/common/ut"
)

func TestOldClient(t *testing.T) {
	raw, err := os.ReadFile("../requests.json")
	if err != nil {
		t.Fatal(err)
	}
	var requests []struct {
		Method, Path string
		Body         json.RawMessage
	}
	if err := json.Unmarshal(raw, &requests); err != nil {
		t.Fatal(err)
	}
	if len(requests) != 3 {
		t.Fatalf("expected 3 requests, got %d", len(requests))
	}
	expected := []int{200, 200, 200}
	if os.Getenv("AVATAR") == "required" {
		expected[0] = 400
	}

	h := server.New()
	register(h)
	// 另挂一个只用于检查绑定字段值的 handler，生成的路由与 handler 保持原样。
	probe := server.New()
	probe.PUT("/user/:id", func(ctx context.Context, c *app.RequestContext) {
		var req profile.UpdateUserRequest
		if err := c.BindAndValidate(&req); err != nil {
			c.String(400, err.Error())
			return
		}
		if req.ID != "42" || req.Nickname != "A" {
			t.Fatalf("wrong binding: %+v", req)
		}
		c.Status(200)
	})
	for i, r := range requests {
		if r.Path != "/user/42" || r.Method != "PUT" {
			t.Fatalf("unexpected request: %+v", r)
		}
		var body map[string]any
		if err := json.Unmarshal(r.Body, &body); err != nil {
			t.Fatal(err)
		}
		if _, ok := body["id"]; ok {
			t.Fatal("id must appear only in path")
		}
		if i == 0 {
			if _, ok := body["avatar"]; ok {
				t.Fatal("expected no avatar")
			}
		}
		if i == 1 && body["avatar"] != "" {
			t.Fatal("expected empty avatar")
		}
		if i == 2 && body["avatar"] != "a.png" {
			t.Fatal("expected avatar a.png")
		}
		for _, srv := range []*server.Hertz{h, probe} {
			resp := ut.PerformRequest(srv.Engine, r.Method, r.Path,
				&ut.Body{Body: strings.NewReader(string(r.Body)), Len: len(r.Body)},
				ut.Header{Key: "Content-Type", Value: "application/json"})
			if resp.Code != expected[i] {
				t.Fatalf("request %d: got %d, want %d: %s", i, resp.Code, expected[i], resp.Body.String())
			}
		}
		t.Logf("%s %s %s -> %d", r.Method, r.Path, strings.Join(strings.Fields(string(r.Body)), ""), expected[i])
	}
}
