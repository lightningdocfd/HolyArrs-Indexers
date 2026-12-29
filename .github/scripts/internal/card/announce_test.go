package card

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const announceTemplate = "../../../../docs/template/announce/example"

func TestAnnounceTemplatePasses(t *testing.T) {
	f, err := OpenAnnounce(announceTemplate)
	if err != nil {
		t.Fatal(err)
	}
	if err := f.Verify(); err != nil {
		t.Fatal(err)
	}
}

func TestAnnounceRefusesWhatCouldBeUnsafe(t *testing.T) {
	b, err := os.ReadFile(filepath.Join(announceTemplate, "announce.json"))
	if err != nil {
		t.Fatal(err)
	}
	for what, swap := range map[string][2]string{
		"unknown key":       {`"format": 1,`, `"format": 1, "tls": false,`},
		"newer format":      {`"format": 1,`, `"format": 2,`},
		"address as server": {"irc.example.org:6697", "10.0.0.1:6697"},
		"announced host":    {"https://tracker.example.org/download", "https://{id}/download"},
		"a key in the url":  {"passkey={passkey}", "passkey=0123456789"},
		"an unknown hole":   {"download/{id}", "download/{other}"},
		"no title group":    {"(?P<title>", "(?P<name>"},
		"a passkey group":   {"(?P<id>", "(?P<passkey>"},
		"an unknown invite": {"{invite_key}", "{password}"},
		"no source":         {"Made up for this template. No real site announces like this.", ""},
	} {
		if _, err := ParseAnnounce([]byte(strings.Replace(string(b), swap[0], swap[1], 1))); err == nil {
			t.Errorf("%s was accepted", what)
		}
	}
}

func TestAnnounceSampleMustMatch(t *testing.T) {
	f, err := OpenAnnounce(announceTemplate)
	if err != nil {
		t.Fatal(err)
	}
	for _, sample := range []string{"", "something else", "New in TV: A (1 GiB)\n"} {
		if _, err := f.Announce.Read(sample); err == nil {
			t.Errorf("%q was read", sample)
		}
	}
}

// The same file as the app's, so neither side accepts what the other does not.
func TestAnnounceSharedCases(t *testing.T) {
	b, err := os.ReadFile("testdata/announce_cases.json")
	if err != nil {
		t.Fatal(err)
	}
	var x struct {
		Cases []struct {
			Name  string          `json:"name"`
			OK    bool            `json:"ok"`
			Entry json.RawMessage `json:"entry"`
		} `json:"cases"`
		Escapes [][2]string `json:"escapes"`
	}
	if err := json.Unmarshal(b, &x); err != nil {
		t.Fatal(err)
	}
	for _, c := range x.Cases {
		if _, err := ParseAnnounce(c.Entry); (err == nil) != c.OK {
			t.Errorf("%s: want ok %v, got %v", c.Name, c.OK, err)
		}
	}
	a := &Announce{Lines: []AnnounceLine{{Pattern: "^(?P<title>.+)$"}}, URL: "https://t.example/{title}"}
	for _, e := range x.Escapes {
		got, err := a.Read(e[0])
		if err != nil || got[0].URL != "https://t.example/"+e[1] {
			t.Errorf("%q: %+v %v", e[0], got, err)
		}
	}
}
