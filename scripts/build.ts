#!/usr/bin/env node

import * as esbuild from "esbuild";
import { readdir, rm, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const srcDir = "src";
const outDir = "dist";

async function run() {
  console.log("Starting bookmarklet build with Node & esbuild...");

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir);

  const files = await readdir(srcDir);
  const entryPoints = files
    .filter((file) => file.endsWith(".ts"))
    .map((file) => path.join(srcDir, file));

  if (entryPoints.length === 0) {
    console.log(`No TypeScript files found in '${srcDir}'.`);
    return;
  }

  const bookmarkletLinks = [];

  for (const entryPoint of entryPoints) {
    const basename = path.basename(entryPoint, ".ts");

    try {
      const result = await esbuild.build({
        entryPoints: [entryPoint],
        bundle: true,
        format: "iife",
        minify: true,
        target: "es2020",
        write: false,
      });

      const rawJs = result.outputFiles[0].text;

      const cleanedJs = rawJs
        .replace(/"use strict";/g, "")
        .trim()
        .replace(/;$/, "");

      const bookmarklet = `javascript:${encodeURIComponent(cleanedJs)}`;
      const outPath = path.join(outDir, `${basename}.bookmarklet.txt`);

      await writeFile(outPath, bookmarklet);
      console.log(`Built ${basename} -> ${outPath}`);

      bookmarkletLinks.push({ name: basename, href: bookmarklet });
    } catch {
      console.error(`Failed to build ${entryPoint}`);
      process.exit(1);
    }
  }

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Bookmarklets</title>
      <style>
        body { font-family: sans-serif; padding: 2rem; background-color: #f4f4f9; }
        a { display: inline-block; padding: 10px 15px; margin: 5px; background-color: #007bff; color: white; text-decoration: none; border-radius: 5px; }
      </style>
    </head>
    <body>
      <h1>Your Bookmarklets</h1>
      ${bookmarkletLinks.map((link) => `<a href="${link.href}">${link.name}</a>`).join("\n")}
    </body>
    </html>
  `;

  await writeFile(path.join(outDir, "index.html"), htmlContent);
  await writeFile(path.join(outDir, ".nojekyll"), "");
  console.log(`Created index.html with ${bookmarkletLinks.length} links.`);
}

await run();
