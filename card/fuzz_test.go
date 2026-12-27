package card

import "testing"

// A malformed card must return an error, never crash.
func FuzzParse(f *testing.F) {
	for _, seed := range []string{"", "{}", `{"id":"x"}`, `{"id":1,"search":[]}`, "[", "null"} {
		f.Add([]byte(seed))
	}
	f.Fuzz(func(t *testing.T, b []byte) {
		if c, err := Parse(b); err == nil && c == nil {
			t.Fatal("no card and no error")
		}
	})
}
