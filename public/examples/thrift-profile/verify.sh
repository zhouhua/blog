#!/bin/sh
set -eu
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/optional" "$work/required"
cp profile.thrift "$work/optional/"
sed 's/optional string avatar (api.body/required string avatar (api.body/' profile.thrift > "$work/required/profile.thrift"
export GOWORK=off CGO_ENABLED=0

for version in optional required; do
  cp generate.mjs call.ts "$work/$version/"
  (
    cd "$work/$version"
    thrift --gen json -out . profile.thrift
    node generate.mjs
    check_types() {
      npx --yes --package=typescript@5.9.3 tsc --strict --noEmit --allowImportingTsExtensions --target es2022 call.ts
    }
    if [ "$version" = optional ]; then
      check_types
      node call.ts > ../requests.json
    else
      if check_types > ../errors.txt 2>&1; then
        echo "Expected a missing-avatar error" >&2
        exit 1
      fi
      cat ../errors.txt
      grep -q 'TS2345' ../errors.txt
      grep -q "Property 'avatar' is missing" ../errors.txt
      test "$(grep -c 'error TS' ../errors.txt)" -eq 1
    fi
    hz new -idl profile.thrift -module example.com/profile
    go mod edit -require=github.com/cloudwego/hertz@v0.10.4 -require=github.com/apache/thrift@v0.13.0
  )
  cp binding_test.go "$work/$version/"
  (cd "$work/$version" && AVATAR="$version" go test -mod=mod -count=1 -v -run TestOldClient .)
done
cmp client.ts "$work/optional/client.ts"
echo "OK: both versions checked against identical requests"
