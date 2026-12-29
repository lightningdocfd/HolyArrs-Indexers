// cardcheck checks every site card offline: the card's rules, its file
// names, and that the reader finds exactly what expected.json says in the
// saved answer. Checking all of indexers/ also checks the site list in the
// README. No network. The same check runs on every pull request.
//
//	go run -C .github/scripts ./cardcheck            check all of indexers/
//	go run -C .github/scripts ./cardcheck indexers/x    check one
//	go run -C .github/scripts ./cardcheck -write indexers/x   (re)write expected.json from the saved answer
//	go run -C .github/scripts ./cardcheck -list            rewrite the site list in the README
//	go run -C .github/scripts ./cardcheck -base origin/main   also compare "uses" with the cards of that commit
package main

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"github.com/HolyArrs/HolyArrs-Indexers/scripts/internal/card"
)

func main() {
	write := flag.Bool("write", false, "write expected.json from the saved answer")
	list := flag.Bool("list", false, "rewrite the site list in the README")
	base := flag.String("base", "", "a commit whose cards must keep their \"uses\"")
	flag.Parse()
	if err := card.EnterRepo(); err != nil {
		fail("%v", err)
	}
	if *list {
		if err := card.WriteList(); err != nil {
			fail("%v", err)
		}
		fmt.Println("README.md: site list written")
		return
	}
	dirs := flag.Args()
	all := len(dirs) == 0
	if all {
		ents, err := os.ReadDir("indexers")
		if err != nil {
			fail("%v", err)
		}
		for _, e := range ents {
			if e.IsDir() {
				dirs = append(dirs, filepath.Join("indexers", e.Name()))
			}
		}
		sort.Strings(dirs)
	}
	bad, announce := 0, 0
	for _, d := range dirs {
		if filepath.Base(filepath.Dir(filepath.Clean(d))) == "announce" || strings.Contains(filepath.ToSlash(d), "/announce/") {
			announce++
			if !check(d, *write) {
				bad++
			}
			continue
		}
		f, err := card.OpenFolder(d)
		if err == nil && *write {
			err = f.WriteExpected()
		}
		if err == nil {
			err = f.Verify()
		}
		if err == nil && *base != "" {
			err = f.KeepsUses(*base)
		}
		if err != nil {
			bad++
			fmt.Printf("✗ %s\n  %v\n", d, indent(err.Error()))
			continue
		}
		fmt.Printf("✓ %s\n", d)
	}
	if all {
		entries, err := card.AnnounceDirs()
		if err != nil {
			fail("%v", err)
		}
		announce += len(entries)
		dirs = append(dirs, entries...)
		for _, d := range entries {
			if !check(d, *write) {
				bad++
			}
		}
	}
	if all && bad == 0 {
		if err := card.CheckList(); err != nil {
			fail("✗ %v", err)
		}
	}
	fmt.Printf("\n%d cards, %d announce entries, %d with problems\n", len(dirs)-announce, announce, bad)
	if bad > 0 {
		os.Exit(1)
	}
}

// check reports on one announce folder.
func check(dir string, write bool) bool {
	f, err := card.OpenAnnounce(dir)
	if err == nil && write {
		err = f.WriteExpected()
	}
	if err == nil {
		err = f.Verify()
	}
	if err != nil {
		fmt.Printf("✗ %s\n  %v\n", dir, indent(err.Error()))
		return false
	}
	fmt.Printf("✓ %s\n", dir)
	return true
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
