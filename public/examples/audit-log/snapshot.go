package audit

import (
	"encoding/json"
	"slices"
)

type Account struct {
	ID         int
	Name       string
	Credential string // 示例：业务对象上有些字段不应该出现在日志里
	Roles      []int
}

// 只记录角色分配需要的字段。角色顺序没有业务含义。
type Snapshot struct {
	ID    int    `json:"id"`
	Name  string `json:"name"`
	Roles []int  `json:"roles"`
}

func snapshot(a Account) Snapshot {
	ids := append([]int{}, a.Roles...)
	slices.Sort(ids)
	return Snapshot{ID: a.ID, Name: a.Name, Roles: slices.Compact(ids)}
}

func changes(before, after Snapshot) ([]int, []int) {
	return difference(after.Roles, before.Roles), difference(before.Roles, after.Roles)
}

func difference(left, right []int) []int {
	seen := make(map[int]bool, len(right))
	for _, id := range right {
		seen[id] = true
	}
	result := []int{}
	for _, id := range left {
		if !seen[id] {
			result = append(result, id)
		}
	}
	return result
}

type Event struct {
	Actor  int      `json:"actor"`
	Action string   `json:"action"`
	Before Snapshot `json:"before"`
	After  Snapshot `json:"after"`
}

func encode(actor int, before, after Snapshot) ([]byte, error) {
	return json.Marshal(Event{Actor: actor, Action: "assign_roles", Before: before, After: after})
}
