# The 3D island on the home page

`world.js` is the scene (three.js). `ui/island-world.js` is the built file the site loads. After an edit:

```
cd scripts/island && npm install && npm run build
```

`ui/home-island.js` handles the signs and panels, `ui/island.css` the looks. The words are in `index.html`.
The pictures `img/island-*.webp` show while the 3D loads, and stay if a browser cannot run it.
