# [emerickbosch.com](https://emerickbosch.com)

Emerick Bosch's personal site.

## Getting started

1\. Install dependencies

```bash
npm install
```

2\. Start the development server

```bash
npm run dev
```

3\. Start coding!

## Development

### Adding new articles

Articles are [MDX](https://mdxjs.com/) files added to [/articles](./articles). Adding a new file will automatically add a new page.

#### Frontmatter

Articles have frontmatter that provides metadata about the article to the site. See the metadata that currently gets used here:

```md
---
title: Discord bot flow
description: The sequence of actions taken by a chatbot.
date: 2020-04-19
faIcon: faRobot
---
```

<dl>
  <dt>title</dt>
  <dd>The title of the article.</dd>
  <dt>description</dt>
  <dd>A short description of what the article is about.</dd>
   <dt>date</dt>
  <dd>The date the article was <i>last edited</i>. This is not a blog, this is a collection of notes which will get updated with time.</dd>
  <dt>faIcon</dt>
  <dd><i>(I realize this is... meh...)</i></dd>
  <dd>Used to add an FontAwesome icon to the article. It is the name of the <i>module export</i> of that icon in <code>@fortawesome/free-solid-svg-icons</code>. New icons must be imported and added to <code>ICONS</code> in <a href="./src/utils/fontAwesome.tsx">the fontAwesome utility</a>; the build fails on an unknown name.</dd>
</dl>

#### Images

Add images to [/public/images/](./public/images/), then reference them in the MDX file. Also works for SVGs.

```md
![alt text](/images/my-image.webp)
```

Run `npx tsx scripts/optimize-images.ts` after adding PNG or JPG images. It converts them to WebP (max 1200px wide) and updates references. Article images get their width and height read at build time and load lazily.

### Drafting in a Claude artifact

Articles can be drafted and previewed in a Claude artifact before they reach the repo. See [specs/](./specs/README.md) for the full design.

```bash
npm run build:kit                                   # preview-kit/dist: kit.js, kit.css
npm run build:artifact -- <draft-dir> <out> --viewer-names   # folder ready to publish as an artifact
npm run draft-to-repo -- <draft-dir> [--update]     # draft files -> articles/, src/app/components/, public/images/
npm run check                                       # tsc + every check:* script
```

A draft folder holds `article.mdx`, `manifest.json`, optional `components/*.tsx`, `images/*` and `notes.md`. See [the sample draft](./preview-kit/fixtures/sample-draft/).

### Styling content

This site uses [Tailwind](https://tailwindcss.com/docs). Use the classes as you need them; I recommend using the global-search on their search. If you need to modify an element globally (should be rare) you can do so in [global.css](./src/styles/global.css).

## Analytics

Visitor stats come from [Umami Cloud](https://cloud.umami.is) (free Hobby plan: 100k events a month, 6 months of history). It sets no cookies; Umami positions this as not needing a cookie consent banner.

- The script is added in [Analytics.tsx](./src/app/Analytics.tsx), loaded from the root layout. It lives outside `components/` because everything there is bundled into the article preview kit, where `next/script` can't run. The website id lives there too.
- It only records visits on `emerickbosch.com` (`data-domains`), so `npm run dev` and previews are not counted.
- Clicks on links to other sites are sent as an `outbound-link-click` event, with the URL as event data. See them under Events in the Umami dashboard.
- Ad blockers may block the script, so the numbers are a lower bound.

Removing analytics means deleting `<Analytics />` from [layout.tsx](./src/app/layout.tsx) and the component file.

## Deploying/maintaining

The website is built/deployed using AWS CodePipeline.

```bash
git push origin master
```

CloudFront compression, caching and the deploy's invalidation permission are set up once with:

```bash
scripts/configure-aws.sh          # preview
scripts/configure-aws.sh --apply  # make the changes
```

For more information on/around deployments, see [the wiki](https://github.com/xpcoffee/emerickbosch.com/wiki/Runbook).
