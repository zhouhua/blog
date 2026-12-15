#!/bin/sh
# 只在独立临时目录生成一次性测试密钥，不修改系统信任设置。
set -eu
umask 077
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"

openssl req -new -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 \
  -nodes -days 1 -subj '/CN=Local Demo CA' -keyout ca.key -out ca.pem \
  -addext 'basicConstraints=critical,CA:TRUE' -addext 'keyUsage=critical,keyCertSign'
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 \
  -nodes -subj '/CN=www.example.test' -keyout site.key -out site.csr
cat > extensions <<'EOF'
basicConstraints=CA:FALSE
keyUsage=digitalSignature
extendedKeyUsage=serverAuth
subjectAltName=DNS:www.example.test
EOF
openssl x509 -req -in site.csr -CA ca.pem -CAkey ca.key -CAcreateserial \
  -days 1 -extfile extensions -out site.pem

# 1. 固定证书，只换验证时使用的主机名。
openssl verify -CAfile ca.pem -purpose sslserver -verify_hostname www.example.test site.pem
if openssl verify -CAfile ca.pem -purpose sslserver -verify_hostname api.example.test site.pem >name.log 2>&1; then
  echo 'Unexpected hostname match' >&2
  exit 1
fi

grep -i "hostname mismatch" name.log

# 2. 用站点证书里的公钥验证一份签名。这里只演示验签，不构造 TLS 报文。
openssl x509 -in site.pem -pubkey -noout > site.pub
printf 'handshake-A' > message
openssl dgst -sha256 -sign site.key -out signature message
openssl dgst -sha256 -verify site.pub -signature signature message

# 3. 换掉签名的私钥，再试一次。
openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:prime256v1 -out another.key
openssl dgst -sha256 -sign another.key -out another.sig message
if openssl dgst -sha256 -verify site.pub -signature another.sig message >key.log 2>&1; then
  echo 'Unexpected signing key match' >&2
  exit 1
fi

grep -i "verification failure" key.log

# 4. 用原来的签名验证一段不同的内容。
printf 'handshake-B' > message
if openssl dgst -sha256 -verify site.pub -signature signature message >message.log 2>&1; then
  echo 'Unexpected message match' >&2
  exit 1
fi
grep -i 'verification failure' message.log
echo 'OK: hostname and signature checks passed'
