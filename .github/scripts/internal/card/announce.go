package card

// An announce entry says how a tracker announces new releases in IRC, so
// HolyArrs can set the site up from the person's nick, password and keys
// alone. The entries go in their own section of the list: a HolyArrs that
// knows nothing of them ignores it, while an unknown key on a card would
// cost it that card.
//
// An entry folder, announce/<id>, holds announce.json, sample.txt (made-up
// lines in the site's format, one announce after another) and expected.json,
// what the line patterns must find in them.

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/url"
	"os"
	"path/filepath"
	"reflect"
	"regexp"
	"regexp/syntax"
	"slices"
	"strconv"
	"strings"
	"unicode"
)

// AnnounceVersion is the announce entry format HolyArrs understands. It skips
// entries with a higher number.
const AnnounceVersion = 1

// InviteKey is the hole in an invite command for the key a person types.
const InviteKey = "{invite_key}"

// Announce is one tracker's IRC announce channel and how to read it.
type Announce struct {
	Schema  string   `json:"$schema,omitempty"`
	Format  int      `json:"format"`
	ID      string   `json:"id"`
	Name    string   `json:"name"`
	About   string   `json:"about"`
	Kinds   []string `json:"kinds"`
	Network struct {
		Name   string `json:"name"`
		Server string `json:"server"` // host:port, always over TLS
		SignIn string `json:"sign_in"`
	} `json:"network"`
	Channel struct {
		Name          string `json:"name"`
		Key           bool   `json:"key,omitempty"`
		InviteCommand string `json:"invite_command,omitempty"`
	} `json:"channel"`
	Announcers []string       `json:"announcers"`
	Lines      []AnnounceLine `json:"lines"`
	URL        string         `json:"url"`
	// Fields says which named group feeds a value HolyArrs knows by another name.
	Fields       map[string]string `json:"fields,omitempty"`
	SecretFields []string          `json:"secret_fields,omitempty"`
	// FreeWords are the tracker's own words for free, beside HolyArrs' own.
	FreeWords          []string `json:"free_words,omitempty"`
	AcceptNotice       bool     `json:"accept_notice,omitempty"`
	MultilineTimeoutMS int      `json:"multiline_timeout_ms,omitempty"`
	Source             string   `json:"source"`
	Maintainers        []string `json:"maintainers"`
}

// AnnounceLine is one line of an announce.
type AnnounceLine struct {
	Pattern  string `json:"pattern"`
	Optional bool   `json:"optional,omitempty"`
}

// The limits HolyArrs puts on a rule; an entry over one is not offered, so it
// is not published. testdata/announce_cases.json is the same file as in the
// app, and both run it.
const (
	maxLines        = 12
	maxPatternBytes = 2000
	// maxInsts caps the compiled size of all patterns together.
	maxInsts     = 4000
	maxMultiline = 600000
	maxFreeWords = 20
	maxFreeBytes = 40
)

var (
	urlHole  = regexp.MustCompile(`\{([A-Za-z0-9_]+)(\|raw)?\}`)
	varName  = regexp.MustCompile(`^[A-Za-z0-9_]+$`)
	origin   = regexp.MustCompile(`^https://([A-Za-z0-9.\-]+|\[[0-9A-Fa-f:.]+\])(:[0-9]{1,5})?(/|$)`)
	onlyHole = regexp.MustCompile(`^(\{[A-Za-z0-9_]+(\|raw)?\})+$`)
	hostName = regexp.MustCompile(`^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]{2,59})$`)
	botNick  = regexp.MustCompile("^[A-Za-z_`^|\\[\\]\\\\][A-Za-z0-9_`^|\\[\\]\\\\-]*$")
	// Query names trackers use for a personal key.
	keyNames     = []string{"authkey", "torrent_pass", "passkey", "pass", "key", "apikey", "api_key", "rss_key", "token", "secret", "auth", "sid", "torrentpass", "pk", "rsskey"}
	words        = regexp.MustCompile(`[A-Za-z0-9]+`)
	hexWord      = regexp.MustCompile(`^[0-9A-Fa-f]+$`)
	releaseNames = []string{"title", "size", "category", "indexer", "uploader", "tags", "infohash", "freeleech", "freeleech_percent"}
)

// ParseAnnounce reads and checks an entry. Unknown keys are refused.
func ParseAnnounce(b []byte) (*Announce, error) {
	if len(b) > MaxBytes {
		return nil, fmt.Errorf("the entry is %d KB; the most is %d KB", len(b)>>10, MaxBytes>>10)
	}
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	var a Announce
	if err := d.Decode(&a); err != nil {
		return nil, fmt.Errorf("not an announce entry: %w", err)
	}
	if err := a.check(); err != nil {
		return nil, err
	}
	return &a, nil
}

func (a *Announce) check() error {
	var errs []error
	bad := func(f string, x ...any) { errs = append(errs, fmt.Errorf(f, x...)) }
	if a.Format != AnnounceVersion {
		bad("format must be %d", AnnounceVersion)
	}
	if !idRe.MatchString(a.ID) {
		bad("id %q: use 1-40 lowercase letters, numbers and dashes", a.ID)
	}
	if strings.TrimSpace(a.Name) == "" || len(a.Name) > 60 || strings.IndexFunc(a.Name, unicode.IsControl) >= 0 {
		bad("name: 1-60 characters")
	}
	if strings.TrimSpace(a.About) == "" || len(a.About) > 160 {
		bad("about: one short line, up to 160 characters")
	}
	if len(a.Kinds) == 0 {
		bad("kinds: at least one of movie, tv, music")
	}
	for _, k := range a.Kinds {
		if !has([]string{"movie", "tv", "music"}, k) {
			bad("kinds: %q is not movie, tv or music", k)
		}
	}
	if strings.TrimSpace(a.Network.Name) == "" || len(a.Network.Name) > 60 {
		bad("network.name: 1-60 characters")
	}
	host, port, err := net.SplitHostPort(a.Network.Server)
	if n, perr := strconv.Atoi(port); err != nil || perr != nil || n < 1 || n > 65535 || !publicName(host) {
		bad("network.server: a host name in lowercase and a port, as in irc.example.org:6697")
	}
	if !has([]string{"none", "nickserv", "sasl"}, a.Network.SignIn) {
		bad(`network.sign_in: "none", "nickserv" or "sasl"`)
	}
	if len(a.Channel.Name) < 2 || len(a.Channel.Name) > 200 || !strings.ContainsAny(a.Channel.Name[:1], "#&+!") || strings.ContainsAny(a.Channel.Name, " ,\x00\x07\r\n") {
		bad("channel.name: starts with # & + or ! and has no space or comma")
	}
	if c := a.Channel.InviteCommand; c != "" {
		rest := strings.NewReplacer("{nick}", "", "{channel}", "", InviteKey, "").Replace(c)
		bot, words := inviteParts(c)
		// A services account (NickServ and the like) obeys whoever is signed
		// in, and a channel or a list would say the key in public.
		if words == "" || !botNick.MatchString(bot) || strings.HasSuffix(strings.ToLower(bot), "serv") ||
			len(c) > 400 || strings.ContainsAny(rest, "{}\x00\r\n") {
			bad("channel.invite_command: a bot's nick and its words, with only {nick}, {channel} and %s filled in; not a services account, a channel or a list", InviteKey)
		}
	}
	if len(a.Announcers) == 0 || slices.ContainsFunc(a.Announcers, func(n string) bool { return strings.TrimSpace(n) == "" }) {
		bad("announcers: at least one nick, none empty")
	}
	for _, n := range a.SecretFields {
		if !varName.MatchString(n) {
			bad("secret_fields: %q is not a group name", n)
		}
	}
	if len(a.FreeWords) > maxFreeWords || slices.ContainsFunc(a.FreeWords, func(w string) bool { return strings.TrimSpace(w) == "" || len(w) > maxFreeBytes }) {
		bad("free_words: up to %d words of 1 to %d characters", maxFreeWords, maxFreeBytes)
	}
	if a.MultilineTimeoutMS > maxMultiline {
		bad("multiline_timeout_ms: up to %d", maxMultiline)
	}
	groups := a.checkLines(bad)
	a.checkURL(groups, bad)
	if strings.TrimSpace(a.Source) == "" {
		bad("source: say where the server, channel and line format came from")
	}
	if len(a.Maintainers) == 0 {
		bad("maintainers: at least one GitHub name")
	}
	return errors.Join(errs...)
}

// checkLines checks the patterns and gives the named groups they define.
func (a *Announce) checkLines(bad func(string, ...any)) map[string]bool {
	groups := map[string]bool{}
	if len(a.Lines) == 0 || len(a.Lines) > maxLines {
		bad("lines: 1 to %d patterns", maxLines)
	}
	insts := 0
	for i, l := range a.Lines {
		if n, err := programSize(l.Pattern); err == nil {
			if insts += n; insts > maxInsts {
				bad("line %d: the patterns are too costly to run (over %d steps)", i+1, maxInsts)
				break
			}
		}
		re, err := regexp.Compile(l.Pattern)
		if err != nil || len(l.Pattern) > maxPatternBytes {
			bad("line %d: not a pattern of up to %d bytes: %v", i+1, maxPatternBytes, err)
			continue
		}
		for _, n := range re.SubexpNames() {
			if n == "passkey" {
				bad("line %d: {passkey} is the person's own key, so no group may have that name", i+1)
			} else if n != "" {
				groups[n] = true
			}
		}
	}
	for field, group := range a.Fields {
		if !has(releaseNames, field) || !groups[group] {
			bad("fields: %q must be a value HolyArrs knows and %q a named group", field, group)
		}
	}
	if !groups[a.group("title")] {
		bad("lines: no (?P<title>...) group")
	}
	return groups
}

// group is the named group that feeds a value.
func (a *Announce) group(value string) string {
	if g := a.Fields[value]; g != "" {
		return g
	}
	return value
}

func (a *Announce) checkURL(groups map[string]bool, bad func(string, ...any)) {
	m := origin.FindStringSubmatch(a.URL)
	var port int
	if m != nil && m[2] != "" {
		port, _ = strconv.Atoi(m[2][1:])
	}
	if m == nil || m[2] != "" && (port < 1 || port > 65535) {
		bad("url: https:// and a fixed host, as in https://tracker.example/download/{id}")
	}
	// Every brace is a whole hole: {name} or {name|raw}.
	if strings.ContainsAny(urlHole.ReplaceAllString(a.URL, ""), "{") {
		bad("url: a { must begin {name} or {name|raw}")
	}
	for _, m := range urlHole.FindAllStringSubmatch(a.URL, -1) {
		if m[1] != "passkey" && !groups[m[1]] {
			bad("url: {%s} has no named group", m[1])
		}
	}
	// A key typed into the address would be published with the entry.
	path, query, _ := strings.Cut(a.URL, "?")
	if p, _, _ := strings.Cut(path, "#"); pathKey(p) {
		bad("url: the path reads like a key; put {passkey} where it goes")
	}
	query, _, _ = strings.Cut(query, "#")
	for _, part := range strings.FieldsFunc(query, func(r rune) bool { return r == '&' || r == ';' }) {
		name, value, _ := strings.Cut(part, "=")
		if n, err := url.QueryUnescape(name); err == nil {
			name = n
		}
		if value != "" && has(keyNames, strings.ToLower(strings.TrimSpace(name))) && !onlyHole.MatchString(value) {
			bad("url: put {passkey} where the key goes, after %s=", name)
		}
	}
}

// pathKey says a fixed part of the path reads like a personal key: the segment
// after one named as a key, or a long run of letters and digits.
func pathKey(path string) bool {
	named := false
	for i, segment := range strings.Split(path, "/") {
		literal := urlHole.ReplaceAllString(segment, " ")
		// The first parts are the scheme and the host.
		if i > 2 {
			if named && strings.TrimSpace(literal) != "" {
				return true
			}
			for _, word := range words.FindAllString(literal, -1) {
				if len(word) >= 16 && hexWord.MatchString(word) && mixed(word, 2) || len(word) >= 24 && mixed(word, 4) {
					return true
				}
			}
		}
		named = has(keyNames, strings.ToLower(segment)) && segment != "auth" && segment != "sid"
	}
	return false
}

// mixed says a word has at least n digits and n letters.
func mixed(word string, n int) bool {
	digits := 0
	for _, r := range word {
		if r >= '0' && r <= '9' {
			digits++
		}
	}
	return digits >= n && len(word)-digits >= n
}

// publicName says host is a name on the public internet. A last label of
// letters rules out every written form of an address, such as 127.1 or 0x7f.1.
func publicName(host string) bool {
	if !hostName.MatchString(host) {
		return false
	}
	return !slices.ContainsFunc([]string{".localhost", ".localdomain", ".local", ".internal", ".lan", ".home.arpa"},
		func(s string) bool { return strings.HasSuffix(host, s) })
}

// inviteParts splits an invite command the way HolyArrs sends it.
func inviteParts(command string) (bot, words string) {
	rest := strings.TrimSpace(command)
	first, after, _ := strings.Cut(rest, " ")
	if strings.EqualFold(first, "msg") || strings.EqualFold(first, "/msg") {
		rest = strings.TrimSpace(after)
	}
	bot, words, _ = strings.Cut(rest, " ")
	return bot, strings.TrimSpace(words)
}

// programSize is how many steps a pattern compiles to once its repeats are
// written out, which is what matching it costs.
func programSize(pattern string) (int, error) {
	re, err := syntax.Parse(pattern, syntax.Perl)
	if err != nil {
		return 0, err
	}
	prog, err := syntax.Compile(re.Simplify())
	if err != nil {
		return 0, err
	}
	return len(prog.Inst), nil
}

// escapeValue writes an announced value into an address as HolyArrs does: a
// space as %20, and a value of dots escaped so it cannot climb the path.
func escapeValue(v string) string {
	switch v {
	case ".":
		return "%2E"
	case "..":
		return "%2E%2E"
	}
	return strings.ReplaceAll(url.QueryEscape(v), "+", "%20")
}

func unsafeRaw(r rune) bool {
	return unicode.IsSpace(r) || unicode.IsControl(r) || unicode.Is(unicode.Cf, r)
}

// Announced is what one sample announce gives.
type Announced struct {
	Title    string `json:"title"`
	Size     string `json:"size,omitempty"`
	Category string `json:"category,omitempty"`
	URL      string `json:"url"`
}

// Read runs the patterns over sample lines. Every line must belong to a whole
// announce, so a pattern that stopped matching is noticed.
func (a *Announce) Read(sample string) ([]Announced, error) {
	var lines []string
	for _, l := range strings.Split(sample, "\n") {
		if l = strings.TrimRight(l, "\r"); l != "" {
			lines = append(lines, l)
		}
	}
	var out []Announced
	for at := 0; at < len(lines); {
		vars := map[string]string{}
		first := at
		for i, p := range a.Lines {
			re, err := regexp.Compile(p.Pattern)
			if err != nil {
				return nil, err
			}
			var m []string
			if at < len(lines) {
				m = re.FindStringSubmatch(lines[at])
			}
			if m == nil {
				if p.Optional && i > 0 {
					continue
				}
				return nil, fmt.Errorf("sample line %d does not match line pattern %d", at+1, i+1)
			}
			for k, n := range re.SubexpNames() {
				if n != "" {
					vars[n] = m[k]
				}
			}
			at++
		}
		if at == first {
			return nil, fmt.Errorf("sample line %d matches no pattern", at+1)
		}
		var missing string
		link := urlHole.ReplaceAllStringFunc(a.URL, func(h string) string {
			n := urlHole.FindStringSubmatch(h)[1]
			if n == "passkey" {
				return h
			}
			if vars[n] == "" {
				missing = n
			}
			if strings.HasSuffix(h, "|raw}") {
				if strings.IndexFunc(vars[n], unsafeRaw) >= 0 {
					missing = n + " without a space or control character"
				}
				return vars[n]
			}
			return escapeValue(vars[n])
		})
		if strings.Count(link, "%00") != strings.Count(a.URL, "%00") {
			missing = "address without %00 from an announced value"
		}
		if missing != "" || vars[a.group("title")] == "" {
			return nil, fmt.Errorf("the announce ending at sample line %d has no %s", at, orTitle(missing))
		}
		out = append(out, Announced{Title: vars[a.group("title")], Size: vars[a.group("size")], Category: vars[a.group("category")], URL: link})
	}
	if len(out) == 0 {
		return nil, errors.New("sample.txt has no announce")
	}
	return out, nil
}

func orTitle(name string) string {
	if name == "" {
		return "title"
	}
	return name
}

// AnnounceFolder is a loaded announce folder.
type AnnounceFolder struct {
	Dir      string
	Announce *Announce
}

// OpenAnnounce loads an announce folder and checks its file names.
func OpenAnnounce(dir string) (*AnnounceFolder, error) {
	b, err := os.ReadFile(filepath.Join(dir, "announce.json"))
	if err != nil {
		return nil, err
	}
	a, err := ParseAnnounce(b)
	if err != nil {
		return nil, err
	}
	if a.ID != filepath.Base(dir) {
		return nil, fmt.Errorf("the folder is %q but the entry's id is %q; they must match", filepath.Base(dir), a.ID)
	}
	ents, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}
	for _, e := range ents {
		if !has([]string{"announce.json", "sample.txt", "expected.json"}, e.Name()) {
			return nil, fmt.Errorf("%s: only announce.json, sample.txt and expected.json belong here", e.Name())
		}
	}
	return &AnnounceFolder{Dir: dir, Announce: a}, nil
}

func (f *AnnounceFolder) read() ([]Announced, error) {
	b, err := os.ReadFile(filepath.Join(f.Dir, "sample.txt"))
	if err != nil {
		return nil, errors.New("no sample.txt: add announce lines in the site's format, with made-up names and ids")
	}
	return f.Announce.Read(string(b))
}

// Verify compares the sample with expected.json.
func (f *AnnounceFolder) Verify() error {
	got, err := f.read()
	if err != nil {
		return err
	}
	b, err := os.ReadFile(filepath.Join(f.Dir, "expected.json"))
	if err != nil {
		return errors.New("no expected.json (cardcheck -write makes it from sample.txt)")
	}
	var want []Announced
	if err := json.Unmarshal(b, &want); err != nil {
		return fmt.Errorf("expected.json: %w", err)
	}
	if !reflect.DeepEqual(got, want) {
		g, _ := json.Marshal(got)
		return fmt.Errorf("the patterns do not give expected.json; they read %s", g)
	}
	return nil
}

// WriteExpected saves expected.json from the sample.
func (f *AnnounceFolder) WriteExpected() error {
	got, err := f.read()
	if err != nil {
		return err
	}
	var b bytes.Buffer
	e := json.NewEncoder(&b)
	e.SetEscapeHTML(false)
	e.SetIndent("", "  ")
	if err := e.Encode(got); err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(f.Dir, "expected.json"), b.Bytes(), 0o644)
}

// AnnounceDirs lists the announce folders, in name order. None yet is fine.
func AnnounceDirs() ([]string, error) {
	ents, err := os.ReadDir("announce")
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var out []string
	for _, e := range ents {
		if e.IsDir() {
			out = append(out, filepath.Join("announce", e.Name()))
		}
	}
	return out, nil
}
