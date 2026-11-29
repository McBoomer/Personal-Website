# website

My personal site: plain HTML, one CSS file, one small JS file. No build step.

```
index.html                    home (about)
writing/index.html            list of posts
writing/spsc-fifo/index.html  first post
assets/css/style.css          all styles, light + dark theme
assets/js/main.js             theme toggle, toronto clock, page weight + load time
```

## Preview locally

```powershell
cd website
python -m http.server 8000
```

Open http://localhost:8000.

## Deploy on GitHub Pages (free)

1. Create a repo on GitHub. Name it `McBoomer.github.io` for the address `https://mcboomer.github.io`, or any name (e.g. `website`) for `https://mcboomer.github.io/website/`. All links are relative, so both work.
2. Push these files:
   ```powershell
   cd website
   git init
   git add .
   git commit -m "first version"
   git branch -M main
   git remote add origin https://github.com/McBoomer/McBoomer.github.io.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, folder `/ (root)`, Save.
4. After a minute or two the site is live at the address from step 1.

## Editing

- **Add a project:** copy the commented `<li>` block in `index.html`.
- **Add a post:** copy `writing/spsc-fifo/` to `writing/<new-slug>/`, edit it, then add a line at the top of the list in `writing/index.html` (newest first).
- **Email:** replace `you@example.com` in `index.html` and `writing/index.html`.
- **Colours:** the variables at the top of `assets/css/style.css`.
