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
	"path/filepath"
	"sort"

	"github.com/HolyArrs/HolyArrs-Indexers/card"
)

type bundle struct {
	Format int               `json:"format"`
	Cards  []json.RawMessage `json:"cards"`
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
	out := bundle{Format: card.Version}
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

func die(err error) {
	fmt.Fprintln(os.Stderr, "✗", err)
	os.Exit(1)
}
