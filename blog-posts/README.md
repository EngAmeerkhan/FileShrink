# How to publish a blog post on FileShrink

Every file in this folder that ends in `.md` becomes a blog post. You can do everything on github.com, from your phone or computer.

## Publish a new post (about 2 minutes)

1. Open this `blog-posts` folder on GitHub.
2. Click **Add file → Create new file**.
3. Name the file with the date and a short name, for example:
   `2026-12-14-how-to-resize-signature-for-online-form.md`
   The part after the date becomes the web address: `/blog/how-to-resize-signature-for-online-form/`
4. Open `_TEMPLATE.md`, copy everything, paste it into your new file, and replace the example text with your post.
5. Click **Commit changes**.

That's it. In 1 to 2 minutes your post is live at `fileshrink.vercel.app/blog/...`. It also appears automatically on the Blog page, in the "Latest from the Blog" section on the homepage, in the sitemap and in the RSS feed.

## The details block at the top

| Field | Required | What it does |
|---|---|---|
| `title` | Yes | Post title and H1 (the big heading on the page). |
| `seo_title` | No | The title Google shows, if you want it different from `title`. Keep it under 60 characters. |
| `breadcrumb` | No | Short name for the breadcrumb trail (Home › Blog › …). |
| `description` | Yes | Shown on Google and on post cards. 120 to 160 characters. |
| `date` | Yes | Format `2026-12-14`. A future date keeps the post hidden until a build runs on or after that day. |
| `keyword` | No | Your focus keyword (used in the page's SEO data). |
| `tags` | No | Like `[photos, forms]`. Used to pick related posts. |
| `tool` | No | Link to a FileShrink tool, shown as a big button after the post, e.g. `/gpa-calculator/`. |
| `tool_name` | No | Text on that button, e.g. `GPA Calculator`. |
| `image` | No | Header image. Upload it to `assets/images/blog/` (1200 × 630 px is ideal). Without one, the FileShrink image is used. |
| `image_alt` | No | Short description of the image, including your keyword. |
| `updated` | No | If you edit an old post later, add the date you changed it. |
| `draft` | No | `true` hides the post until you change it to `false`. |
| `slug` | No | Choose a custom web address instead of the file name. |

## Tips

- A `## Frequently asked questions` section with `###` questions is turned into FAQ data for Google automatically.
- Use `##` for main headings. Posts with 3 or more `##` headings get an automatic "On this page" contents box.
- Link to at least one FileShrink tool in every post.
- If something is wrong in the details block (for example a missing title), the site will not update and the previous version stays live. Check the Vercel deployment message to see which file needs fixing.
- Files that start with `_` (like `_TEMPLATE.md`) and this README are never published.
