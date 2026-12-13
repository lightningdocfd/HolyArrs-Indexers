// sign signs dist/cards.json with the list key and writes
// dist/cards.signed.json, the file HolyArrs downloads. The key comes from
// CARDS_SIGNING_KEY (base64 ed25519 seed or private key) and is never
// written anywhere. Run bundle first.
package main

import (
	"crypto/ed25519"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"strings"
)

type signed struct {
	Payload   []byte `json:"payload"`
	Signature []byte `json:"signature"`
}

func main() {
	priv, err := key(os.Getenv("CARDS_SIGNING_KEY"))
	if err != nil {
		die(err)
	}
	payload, err := os.ReadFile("dist/cards.json")
	if err != nil {
		die(fmt.Errorf("run bundle first: %w", err))
	}
	out, err := json.Marshal(signed{Payload: payload, Signature: ed25519.Sign(priv, payload)})
	if err != nil {
		die(err)
	}
	if err := os.WriteFile("dist/cards.signed.json", out, 0o644); err != nil {
		die(err)
	}
	pub := priv.Public().(ed25519.PublicKey)
	fmt.Printf("dist/cards.signed.json signed with %s\n", base64.StdEncoding.EncodeToString(pub))
}

func key(s string) (ed25519.PrivateKey, error) {
	b, err := base64.StdEncoding.DecodeString(strings.TrimSpace(s))
	switch {
	case s == "":
		return nil, errors.New("CARDS_SIGNING_KEY is not set")
	case err != nil:
		return nil, errors.New("CARDS_SIGNING_KEY is not base64")
	case len(b) == ed25519.SeedSize:
		return ed25519.NewKeyFromSeed(b), nil
	case len(b) == ed25519.PrivateKeySize:
		return ed25519.PrivateKey(b), nil
	}
	return nil, errors.New("CARDS_SIGNING_KEY is not an ed25519 key")
}

func die(err error) {
	fmt.Fprintln(os.Stderr, "✗", err)
	os.Exit(1)
}
