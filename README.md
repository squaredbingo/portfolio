# Zubair Yousuf — Portfolio

A 3D portfolio site. As you scroll, one glowing "request" travels through a backend
(API gateway → rate limiter → Kafka → Postgres → SSE) and ends at a desk by the lake in Srinagar.

It is plain HTML, CSS and JavaScript. There is nothing to install and no build step.

## What's in the folder

| File | What it is |
| --- | --- |
| `index.html` | All the text: hero, experience, projects, stack, contact |
| `style.css` | Colors, fonts, layout |
| `main.js` | The 3D scene (Three.js, loaded from a CDN) |
| `Zubair-Yousuf-Resume.pdf` | The résumé behind the "Download résumé" buttons |

## 1. Look at it on your computer

Opening `index.html` by double-clicking will **not** show the 3D scene, because browsers block
JavaScript modules on `file://` pages. Start a tiny local server instead.

With Python installed, open a terminal in this folder and run:

```
python -m http.server 5173
```

Or with Node.js:

```
npx serve .
```

Then open http://localhost:5173 in Chrome or Edge.

## 2. Put it online for free (GitHub Pages)

Your GitHub account already has a repo called `squaredbingo.github.io`. It is a fork of an
old site. The cleanest route is to replace it:

1. On GitHub, open `squaredbingo.github.io` → **Settings** → scroll to the bottom → **Delete this repository**.
   (This deletes the old forked site. Skip this step if you want to keep it, and use option B below.)
2. Create a new **public** repository named exactly `squaredbingo.github.io`.
3. Upload the files: on the new repo page click **uploading an existing file**, drag in
   `index.html`, `style.css`, `main.js` and `Zubair-Yousuf-Resume.pdf`, then **Commit changes**.
4. Go to **Settings → Pages**. Under "Build and deployment", set Source to **Deploy from a branch**,
   branch **main**, folder **/ (root)**, and save.
5. Wait 1–2 minutes. The site is live at **https://squaredbingo.github.io**.

**Option B (keep the old site):** create a repo with any name, for example `portfolio`, and do
steps 3–4. The site will be at `https://squaredbingo.github.io/portfolio/`.

Alternatives: drag the folder onto https://app.netlify.com/drop, or import the repo on Vercel.
Both are free.

After it's live, add the link to your résumé, your LinkedIn "Featured" section and your GitHub profile.

## 3. How to update the content

Everything you'd want to change is in `index.html`. Open it in any editor (VS Code, Notepad++).

- **Hero numbers** (`~2 yrs`, `+35%`, ...): search for `class="proof"`.
- **Availability badge**: search for `Open to backend roles`.
- **Experience**: search for `class="timeline"`. Each job is one `<li>` block.
- **Projects**: each project is an `<article class="card spot">` block. Copy one to add a new project.
  - Live badge: `<span class="tag live">Live</span>`
  - Private repo badge: `<span class="tag lock">Private repo</span>`
- **Skills**: search for `class="stack"`.
- **Résumé**: replace `Zubair-Yousuf-Resume.pdf` with a new file using the **same name**.
- **Email / LinkedIn / GitHub links**: search for `mailto:`, `linkedin.com` and `github.com/squaredbingo`.
  Also update the same links in the `application/ld+json` block near the top (Google reads it).

After editing, upload the changed file to the GitHub repo again (or `git push`). The site updates in about a minute.

### Things you might want to add
- **Phone number**: left off on purpose for privacy. Add it to the contact section if you want it public.
- **kashmiri-idioms**: currently links to the npm page. If the `user2695` GitHub account is yours,
  you can add a "Source" link to `https://github.com/user2695/kashmiri-idioms`.
- **Link preview image**: take a screenshot of the hero, save it as `og.png` in this folder and add
  `<meta property="og:image" content="https://squaredbingo.github.io/og.png" />` in the `<head>`.
  LinkedIn and Slack will then show it when the link is shared.

## 4. Features to know about

- **Quick view** (top right): turns the 3D off for people who want to skim. The choice is remembered.
- **Reduced motion**: if a visitor's computer has "reduce motion" / "animation effects off" turned on,
  the site automatically shows the plain version. Add `?3d=1` to the URL to force the 3D on,
  for example `https://squaredbingo.github.io/?3d=1`.
- **Day / night**: the lake scene at the bottom shows a sun or a moon depending on the current time in Srinagar.
- **Mobile**: works on phones; the bottom progress bar is hidden there.
