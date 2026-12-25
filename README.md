# David Matute-Jimenez

[Explore my portfolio](https://davidmatutejimenez.github.io/) · [Professional view](https://davidmatutejimenez.github.io/?view=professional) · [Résumé (PDF)](resume.pdf)

I’m David, a cybersecurity graduate with a background in computer science. I’m especially interested in how analysts piece together what happened during a security incident and how AI can help them make decisions.

[![David Matute-Jimenez’s pixel art portfolio, with a trail of coins beside a mountain lake](preview.png)](https://davidmatutejimenez.github.io/)

## A few projects to start with

- **Wazuh detection lab** — I wrote a rule that connects a series of failed SSH logins to a successful login from the same IP address.
- **Incident response research** — I built a web application for a University at Albany study on when people accept or override an AI assistant’s risk assessment.
- **Synthetic image attribution** — My team studied how common image edits affect a model’s ability to identify which AI generator created an image.

## Exploring the site

Move left and right with the arrow keys. Press ↑ (Jump) to land on a block, then jump across to the next one or walk off the edge. To open a section, stand underneath its block and press Space (Hit), or click or tap the block directly. Enter opens the nearest section and Escape closes it. Collect all five coins for a hint about my favorite soccer team.

You can also scroll through everything or use the professional view. Both views share the same projects, experience, skills and credentials.

## Running locally

The site uses HTML, CSS and vanilla JavaScript. From the repository folder, run

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost on port 8000](http://127.0.0.1:8000/). Edit the content in `index.html`, styling in `styles.css` and interactions in `portfolio.js`. GitHub Pages serves the site from the root of `main`.
