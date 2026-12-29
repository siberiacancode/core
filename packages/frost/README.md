<div align="center">
  <a href="https://siberiacancode.dev/frost/">
    <picture>
      <img alt="Frost logo" src="https://siberiacancode.dev/branding/frost.png" height="128">
    </picture>
  </a>
  <h1>Frost</h1>

<a href="https://www.npmjs.com/package/@siberiacancode/frost"><img alt="NPM version" src="https://img.shields.io/npm/v/@siberiacancode/frost.svg?style=for-the-badge&labelColor=000000"></a>
<a href="https://github.com/siberiacancode/core/blob/main/LICENSE"><img alt="License" src="https://img.shields.io/npm/l/@siberiacancode/frost.svg?style=for-the-badge&labelColor=000000"></a>

</div>

Frost finds outdated packages and known vulnerabilities in your Node.js project. It shows which dependency pulled in a vulnerable version and where a fix is available.

## Documentation

Visit [siberiacancode.dev/docs/frost](https://siberiacancode.dev/docs/frost/) for installation and CLI examples.

## Getting started

Install Frost in a project running Node.js 22 or later.

```bash
npm install @siberiacancode/frost
```

Run the check from the directory containing your `package.json` and lockfile.

```bash
npx --no-install frost
```

Frost leaves your files unchanged. By default, it sends direct dependency names to npm and package names and versions to OSV.
