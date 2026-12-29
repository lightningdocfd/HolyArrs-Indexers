// bundle checks every card and writes them as one file, dist/list.json,
// the list HolyArrs reads. Samples and expected results stay in the repo;
// only the cards ship. The file is sorted by id, so the same cards always
// give the same bytes, and its SHA-256 goes into dist/list.json.sha256.
package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/HolyArrs/HolyArrs-Indexers/scripts/internal/card"
)

// listFormat is the format of the list itself, not of a card in it. Each card
// carries its own, and HolyArrs skips the ones newer than it knows.
const listFormat = 1

type bundle struct {
	Format int `json:"format"`
	// Counter grows with every change to the cards: the time of the last
	// commit under indexers/ or announce/. HolyArrs uses a downloaded list only when its
	// counter is above the one it has.
	Counter uint64            `json:"counter"`
	Cards   []json.RawMessage `json:"cards"`
	// Announce holds the IRC announce entries, beside the cards so that a
	// HolyArrs from before them ignores the section.
	Announce []json.RawMessage `json:"announce,omitempty"`
}

func main() {
	if err := card.EnterRepo(); err != nil {
		die(err)
	}
	ents, err := os.ReadDir("indexers")
	if err != nil {
		die(err)
	}
	var ids []string
	for _, e := range ents {
		if e.IsDir() {
			ids = append(ids, e.Name())
		}
	}
	sort.Strings(ids)
	out := bundle{Format: listFormat, Counter: counter()}
	for _, id := range ids {
		f, err := card.OpenFolder(filepath.Join("indexers", id))
		if err == nil {
			err = f.Verify()
		}
		if err != nil {
			die(fmt.Errorf("%s: %w", id, err))
		}
		f.Card.Schema = ""
		b, err := json.Marshal(f.Card)
		if err != nil {
			die(err)
		}
		out.Cards = append(out.Cards, b)
	}
	dirs, err := card.AnnounceDirs()
	if err != nil {
		die(err)
	}
	for _, dir := range dirs {
		f, err := card.OpenAnnounce(dir)
		if err == nil {
			err = f.Verify()
		}
		if err != nil {
			die(fmt.Errorf("%s: %w", dir, err))
		}
		f.Announce.Schema = ""
		var b bytes.Buffer
		e := json.NewEncoder(&b)
		e.SetEscapeHTML(false)
		if err := e.Encode(f.Announce); err != nil {
			die(err)
		}
		out.Announce = append(out.Announce, bytes.TrimSpace(b.Bytes()))
	}
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(out); err != nil {
		die(err)
	}
	os.MkdirAll("dist", 0o755)
	if err := os.WriteFile("dist/list.json", buf.Bytes(), 0o644); err != nil {
		die(err)
	}
	sum := sha256.Sum256(buf.Bytes())
	os.WriteFile("dist/list.json.sha256", []byte(hex.EncodeToString(sum[:])+"  list.json\n"), 0o644)
	fmt.Printf("dist/list.json: %d cards, %d announce entries, %d KB\n", len(out.Cards), len(out.Announce), (buf.Len()+1023)>>10)
}

// counter is INDEXERS_COUNTER when set (the signing job sets the time it runs,
// which no contributor controls), else the commit time of the last change
// under indexers/ or announce/ for local builds. A time in the future is refused: it would
// shut out every later list.
func counter() uint64 {
	v := os.Getenv("INDEXERS_COUNTER")
	if v == "" {
		b, err := exec.Command("git", "log", "-1", "--format=%ct", "--", "indexers", "announce").Output()
		if err != nil {
			return 0
		}
		v = strings.TrimSpace(string(b))
	}
	n, err := strconv.ParseUint(v, 10, 64)
	if err != nil {
		die(fmt.Errorf("counter %q is not a number", v))
	}
	if n > uint64(time.Now().Add(time.Hour).Unix()) {
		die(fmt.Errorf("counter %d is in the future", n))
	}
	return n
}

func die(err error) {
	fmt.Fprintln(os.Stderr, "✗", err)
	os.Exit(1)
}
