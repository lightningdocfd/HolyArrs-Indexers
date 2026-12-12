package card

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"reflect"

	"github.com/HolyArrs/HolyArrs-Indexers/readers"
)

// A site folder holds card.json, one saved answer (sample.json, sample.xml
// or sample.html) and expected.json, what the reader must find in it.

// SampleExt is the sample file's extension for each reader.
var SampleExt = map[string]string{"json": ".json", "rss": ".xml", "html": ".html"}

// Expected is what a sample must give.
type Expected struct {
	Count int            `json:"count"`
	First []readers.Item `json:"first"`
}

// Folder is a loaded site folder.
type Folder struct {
	Dir    string
	Card   *Card
	Sample string
}

// OpenFolder loads a site folder and checks its file names.
func OpenFolder(dir string) (*Folder, error) {
	c, err := Load(filepath.Join(dir, "card.json"))
	if err != nil {
		return nil, err
	}
	if c.ID != filepath.Base(dir) {
		return nil, fmt.Errorf("the folder is %q but the card's id is %q; they must match", filepath.Base(dir), c.ID)
	}
	f := &Folder{Dir: dir, Card: c, Sample: filepath.Join(dir, "sample"+SampleExt[c.Reader.Type])}
	ents, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}
	allowed := map[string]bool{"card.json": true, "expected.json": true, filepath.Base(f.Sample): true}
	for _, e := range ents {
		if !allowed[e.Name()] {
			return nil, fmt.Errorf("%s: only card.json, %s and expected.json belong here", e.Name(), filepath.Base(f.Sample))
		}
	}
	return f, nil
}

// ReadSample runs the card's reader on its saved answer.
func (f *Folder) ReadSample() ([]readers.Item, error) {
	raw, err := os.ReadFile(f.Sample)
	if err != nil {
		return nil, fmt.Errorf("no saved answer: add %s (cardtry -save makes it)", filepath.Base(f.Sample))
	}
	r, err := readers.Compile(f.Card.Reader, f.Card.Addresses[0])
	if err != nil {
		return nil, err
	}
	return r.Read(raw)
}

// ExpectedOf is what expected.json holds for these items: the count and the first three.
func ExpectedOf(items []readers.Item) Expected {
	n := min(3, len(items))
	return Expected{Count: len(items), First: items[:n]}
}

// Verify compares the sample with expected.json.
func (f *Folder) Verify() error {
	items, err := f.ReadSample()
	if err != nil {
		return err
	}
	if len(items) == 0 {
		return errors.New("the saved answer gives no results; save one that has some")
	}
	b, err := os.ReadFile(filepath.Join(f.Dir, "expected.json"))
	if err != nil {
		return errors.New("no expected.json (cardcheck -write makes it from the saved answer)")
	}
	var want Expected
	if err := json.Unmarshal(b, &want); err != nil {
		return fmt.Errorf("expected.json: %w", err)
	}
	got := ExpectedOf(items)
	// Compare through JSON, the way the file is written.
	gb, _ := json.Marshal(got)
	var g Expected
	_ = json.Unmarshal(gb, &g)
	if g.Count != want.Count {
		return fmt.Errorf("the reader finds %d results; expected.json says %d", g.Count, want.Count)
	}
	for i := range want.First {
		if i >= len(g.First) || !reflect.DeepEqual(g.First[i], want.First[i]) {
			wb, _ := json.Marshal(want.First[i])
			var hb []byte
			if i < len(g.First) {
				hb, _ = json.Marshal(g.First[i])
			}
			return fmt.Errorf("result %d differs\n  expected: %s\n  read:     %s", i+1, wb, hb)
		}
	}
	return nil
}

// WriteExpected saves expected.json from the sample.
func (f *Folder) WriteExpected() error {
	items, err := f.ReadSample()
	if err != nil {
		return err
	}
	b, _ := json.MarshalIndent(ExpectedOf(items), "", "  ")
	return os.WriteFile(filepath.Join(f.Dir, "expected.json"), append(b, '\n'), 0o644)
}
