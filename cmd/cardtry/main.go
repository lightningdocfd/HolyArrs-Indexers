// cardtry runs one search with a card against the real site and shows what
// the reader finds. With -save it keeps the answer as the card's sample and
// writes expected.json, which is how a new card gets its test.
//
//	go run ./cmd/cardtry -q "big buck bunny" sites/knaben
//	go run ./cmd/cardtry -q "big buck bunny" -kind movie -save sites/knaben
//
// For a site with sign_in "key" or "cookie", put the value in the
// HOLYARRS_CARD_SECRET environment variable. It is never saved or printed,
// and -save refuses to keep an answer from a signed-in search.
package main

import (
	"bytes"
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/HolyArrs/HolyArrs-Indexers/card"
	"github.com/HolyArrs/HolyArrs-Indexers/readers"
)

func main() {
	q := flag.String("q", "", "words to search for")
	imdb := flag.String("imdb", "", "IMDb id such as tt0111161")
	kind := flag.String("kind", "", "movie, tv, music or book (default: the card's first)")
	latest := flag.Bool("latest", false, "read the newest list instead of searching")
	save := flag.Bool("save", false, "keep the answer as the sample and write expected.json")
	flag.Parse()
	if flag.NArg() != 1 {
		fmt.Fprintln(os.Stderr, "usage: cardtry -q words [-kind movie] [-save] sites/<id>")
		os.Exit(2)
	}
	f, err := card.OpenFolder(flag.Arg(0))
	if err != nil {
		die(err)
	}
	c := f.Card
	if *kind == "" {
		*kind = c.Kinds[0]
	}
	secret := os.Getenv("HOLYARRS_CARD_SECRET")
	if c.SignIn.Type != "none" && secret == "" {
		die(fmt.Errorf("this site needs a %s: set HOLYARRS_CARD_SECRET", c.SignIn.Type))
	}
	if *save && secret != "" {
		die(fmt.Errorf("-save keeps the site's answer in the repo; for a signed-in site, save a page by hand and remove anything personal first"))
	}
	req := &c.Search
	if *latest {
		if c.Latest == nil {
			die(fmt.Errorf("this card has no latest list"))
		}
		req = c.Latest
	}
	b, err := c.Build(req, c.Addresses[0], card.Query{Text: *q, IMDb: *imdb, Kind: *kind, Key: secret, Cookie: secret})
	if err != nil {
		die(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Duration(c.Pacing.TimeoutMS)*time.Millisecond)
	defer cancel()
	hr, err := http.NewRequestWithContext(ctx, b.Method, b.URL, bytes.NewReader(b.Body))
	if err != nil {
		die(errors.New(mask(err.Error(), secret)))
	}
	hr.Header.Set("User-Agent", "HolyArrs-Indexers cardtry")
	for k, v := range b.Headers {
		hr.Header.Set(k, v)
	}
	start := time.Now()
	resp, err := client.Do(hr)
	if err != nil {
		die(errors.New(mask(err.Error(), secret)))
	}
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
	resp.Body.Close()
	took := time.Since(start)
	if err != nil {
		die(err)
	}
	r, err := readers.Compile(c.Reader, c.Addresses[0])
	if err != nil {
		die(err)
	}
	parse := time.Now()
	items, err := r.Read(raw)
	parsed := time.Since(parse)
	fmt.Printf("%s %s -> %d, %d KB in %d ms; read in %.2f ms\n", b.Method, mask(b.URL, secret), resp.StatusCode, len(raw)>>10, took.Milliseconds(), float64(parsed.Microseconds())/1000)
	if err != nil {
		die(err)
	}
	fmt.Printf("%d results\n", len(items))
	for i, it := range items[:min(5, len(items))] {
		s := "-"
		if it.Seeders != nil {
			s = fmt.Sprint(*it.Seeders)
		}
		fmt.Printf("  %d. %s  [%s, %s seeders]\n", i+1, it.Title, human(it.Size), s)
	}
	if *save {
		if resp.StatusCode != 200 || len(items) == 0 {
			die(fmt.Errorf("not saved: keep an answer that has results"))
		}
		if err := os.WriteFile(f.Sample, raw, 0o644); err != nil {
			die(err)
		}
		if err := f.WriteExpected(); err != nil {
			die(err)
		}
		fmt.Printf("saved %s and expected.json\n", f.Sample)
	}
}

// mask hides the secret, raw or escaped, in anything printed.
func mask(s, secret string) string {
	if secret == "" {
		return s
	}
	for _, v := range []string{secret, url.QueryEscape(secret), url.PathEscape(secret)} {
		s = strings.ReplaceAll(s, v, "•••")
	}
	return s
}

// client refuses redirects that leave https or the site's host, so a
// secret in the request never goes anywhere else.
var client = &http.Client{CheckRedirect: func(r *http.Request, via []*http.Request) error {
	if len(via) >= 5 || r.URL.Scheme != "https" || r.URL.Host != via[0].URL.Host {
		return errors.New("the site redirected somewhere else; not followed")
	}
	return nil
}}

func human(n int64) string {
	switch {
	case n >= 1<<30:
		return fmt.Sprintf("%.1f GiB", float64(n)/(1<<30))
	case n >= 1<<20:
		return fmt.Sprintf("%.0f MiB", float64(n)/(1<<20))
	}
	return fmt.Sprintf("%d B", n)
}

func die(err error) {
	fmt.Fprintln(os.Stderr, "✗", err)
	os.Exit(1)
}
