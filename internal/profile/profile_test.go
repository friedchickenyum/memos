package profile

import (
	"strings"
	"testing"
)

func TestAllowAnonymous(t *testing.T) {
	cases := []struct {
		name string
		url  string
		want bool
	}{
		{"empty is private", "", false},
		{"whitespace only is private", "   ", false},
		{"configured url is public", "https://memos.example.com", true},
		{"configured url with padding is public", "  https://memos.example.com  ", true},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			p := &Profile{InstanceURL: c.url}
			if got := p.AllowAnonymous(); got != c.want {
				t.Fatalf("AllowAnonymous() with InstanceURL=%q = %v, want %v", c.url, got, c.want)
			}
		})
	}
}

func TestLocalModeUsesLoopbackOnly(t *testing.T) {
	t.Run("defaults to IPv4 loopback", func(t *testing.T) {
		p := &Profile{LocalMode: true, Data: t.TempDir(), Driver: "sqlite"}
		if err := p.Validate(); err != nil {
			t.Fatalf("Validate() error = %v", err)
		}
		if p.Addr != "127.0.0.1" {
			t.Fatalf("Addr = %q, want 127.0.0.1", p.Addr)
		}
	})

	t.Run("rejects network binding", func(t *testing.T) {
		p := &Profile{LocalMode: true, Addr: "0.0.0.0", Data: t.TempDir(), Driver: "sqlite"}
		err := p.Validate()
		if err == nil || !strings.Contains(err.Error(), "loopback") {
			t.Fatalf("Validate() error = %v, want loopback error", err)
		}
	})
}
