package readers

import "testing"

// A selector from a card must parse or be refused, never crash.
func FuzzParseSelector(f *testing.F) {
	for _, seed := range []string{"", "a", "div.item > a", "tr:nth-child(2) td", "[href]", ">>"} {
		f.Add(seed)
	}
	f.Fuzz(func(t *testing.T, s string) {
		if sel, err := parseSelector(s); err == nil && sel == nil {
			t.Fatal("no selector and no error")
		}
	})
}
