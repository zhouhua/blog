package audit

import (
	"slices"
	"strings"
	"testing"
)

func TestRoleChange(t *testing.T) {
	a := Account{ID: 42, Name: "alex", Credential: "do-not-log", Roles: []int{5, 2}}
	before := snapshot(a)
	if !slices.Equal(a.Roles, []int{5, 2}) {
		t.Fatal("snapshot modified input")
	}
	a.Roles[0] = 8 // 模拟复用原切片的更新
	after := snapshot(a)
	add, remove := changes(before, after)
	if !slices.Equal(add, []int{8}) || !slices.Equal(remove, []int{5}) {
		t.Fatal(add, remove)
	}
	raw, err := encode(7, before, after)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(raw), a.Credential) {
		t.Fatal("unexpected field")
	}
	t.Log(string(raw))
	t.Log("added", add, "removed", remove)
}

func TestOrderOnly(t *testing.T) {
	a := snapshot(Account{Roles: []int{5, 2}})
	b := snapshot(Account{Roles: []int{2, 5, 5}})
	add, remove := changes(a, b)
	if len(add)+len(remove) != 0 {
		t.Fatal(add, remove)
	}
}

func TestClearRoles(t *testing.T) {
	before := snapshot(Account{ID: 42, Name: "alex", Roles: []int{5, 2}})
	after := snapshot(Account{ID: 42, Name: "alex"})
	add, remove := changes(before, after)
	if len(add) != 0 || !slices.Equal(remove, []int{2, 5}) {
		t.Fatal(add, remove)
	}
	raw, err := encode(7, before, after)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(raw), `"roles":[]`) {
		t.Fatal(string(raw))
	}
}
