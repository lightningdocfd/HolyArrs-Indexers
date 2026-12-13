// bundle checks every card and writes them as one file, dist/cards.json,
// the list HolyArrs reads. Samples and expected results stay in the repo;
// only the cards ship. The file is sorted by id, so the same cards always
// give the same bytes, and its SHA-256 goes into dist/cards.json.sha256.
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

	"github.com/HolyArrs/HolyArrs-Indexers/card"
)

type bundle struct {
	Format int `json:"format"`
	// Counter grows with every change to the cards: the time of the last
	// commit under sites/. HolyArrs uses a downloaded list only when its
	// counter is above the one it has.
	Counter uint64            `json:"counter"`
	Cards   []json.RawMessage `json:"cards"`
}

func main() {
	ents, err := os.ReadDir("sites")
	if err != nil {
		die(fmt.Errorf("run this from the top of the repo: %w", err))
	}
	var ids []string
	for _, e := range ents {
		if e.IsDir() {
			ids = append(ids, e.Name())
		}
	}
	sort.Strings(ids)
	out := bundle{Format: card.Version, Counter: counter()}
	for _, id := range ids {
		f, err := card.OpenFolder(filepath.Join("sites", id))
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
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(out); err != nil {
		die(err)
	}
	os.MkdirAll("dist", 0o755)
	if err := os.WriteFile("dist/cards.json", buf.Bytes(), 0o644); err != nil {
		die(err)
	}
	sum := sha256.Sum256(buf.Bytes())
	os.WriteFile("dist/cards.json.sha256", []byte(hex.EncodeToString(sum[:])+"  cards.json\n"), 0o644)
	fmt.Printf("dist/cards.json: %d cards, %d KB\n", len(out.Cards), (buf.Len()+1023)>>10)
}

// counter is CARDS_COUNTER when set (the signing job sets the time it runs,
// which no contributor controls), else the commit time of the last change
// under sites/ for local builds. A time in the future is refused: it would
// shut out every later list.
func counter() uint64 {
	v := os.Getenv("CARDS_COUNTER")
	if v == "" {
		b, err := exec.Command("git", "log", "-1", "--format=%ct", "--", "sites").Output()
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
