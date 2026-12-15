package api

import (
	"encoding/json"
	"testing"
)

func TestAvatar(t *testing.T) {
	for _, raw := range []string{
		`{"nickname":"A"}`,
		`{"nickname":"A","avatar":""}`,
		`{"nickname":"A","avatar":null}`,
	} {
		var body UpdateUserRequest
		if err := json.Unmarshal([]byte(raw), &body); err != nil {
			t.Errorf("%s: %v", raw, err)
			continue
		}
		out, err := json.Marshal(body)
		if err != nil {
			t.Fatal(err)
		}
		t.Logf("%s -> %s", raw, out)
	}
}
