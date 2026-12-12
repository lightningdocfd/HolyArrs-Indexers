// cardcheck checks every site card offline: the card's rules, its file
// names, and that the reader finds exactly what expected.json says in the
// saved answer. No network. The same check runs on every pull request.
//
//	go run ./cmd/cardcheck            check all of sites/
//	go run ./cmd/cardcheck sites/x    check one
//	go run ./cmd/cardcheck -write sites/x   (re)write expected.json from the saved answer
package main

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"sort"

	"github.com/HolyArrs/HolyArrs-Indexers/card"
)

func main() {
	write := flag.Bool("write", false, "write expected.json from the saved answer")
	flag.Parse()
	dirs := flag.Args()
	if len(dirs) == 0 {
		ents, err := os.ReadDir("sites")
		if err != nil {
			fail("run this from the top of the repo: %v", err)
		}
		for _, e := range ents {
			if e.IsDir() {
				dirs = append(dirs, filepath.Join("sites", e.Name()))
			}
		}
		sort.Strings(dirs)
	}
	bad := 0
	for _, d := range dirs {
		f, err := card.OpenFolder(d)
		if err == nil && *write {
			err = f.WriteExpected()
		}
		if err == nil {
			err = f.Verify()
		}
		if err != nil {
			bad++
			fmt.Printf("✗ %s\n  %v\n", d, indent(err.Error()))
			continue
		}
		fmt.Printf("✓ %s\n", d)
	}
	fmt.Printf("\n%d cards, %d with problems\n", len(dirs), bad)
	if bad > 0 {
		os.Exit(1)
	}
}

func indent(s string) string {
	out := []rune{}
	for _, r := range s {
		out = append(out, r)
		if r == '\n' {
			out = append(out, ' ', ' ')
		}
	}
	return string(out)
}

func fail(f string, a ...any) {
	fmt.Fprintf(os.Stderr, f+"\n", a...)
	os.Exit(2)
}
