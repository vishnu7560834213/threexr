#!/usr/bin/env node
const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');

function log(...args){ console.log('[create-threexr]', ...args); }

async function copyDir(src, dest) {
  const entries = await fsp.readdir(src, { withFileTypes: true });
  await fsp.mkdir(dest, { recursive: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else if (entry.isFile()) {
      await fsp.copyFile(srcPath, destPath);
    }
  }
}

async function replaceInFile(filePath, name) {
  try {
    let content = await fsp.readFile(filePath, 'utf8');
    content = content.replace(/\{\{name\}\}/g, name);
    await fsp.writeFile(filePath, content, 'utf8');
  } catch (err) {
    // ignore missing files
  }
}

async function main(){
  const args = process.argv.slice(2);
  if (!args[0]){
    console.error('Usage: create-threexrapp <project-name> [--no-install]');
    process.exit(1);
  }
  const name = args[0];
  const skipInstall = args.includes('--no-install') || args.includes('-n');
  const target = path.resolve(process.cwd(), name);

  if (fs.existsSync(target) && fs.readdirSync(target).length > 0){
    console.error('Target directory exists and is not empty:', target);
    process.exit(1);
  }

  const templateDir = path.join(__dirname, 'template');
  try{
    // Copy only the intended template files to avoid accidentally copying package files
    // from inside node_modules. This ensures the generated project is flat and contains
    // only the app files and a single `package.json` for the scaffolded app.
    const templateFiles = [
      'index.html',
      'initializePhysicsAndPlayer.js',
      'playerController.js',
      'scene1.js',
      'vr.js',
      'style.css',
      'README.md',
      'package.json'
    ];
    await fsp.mkdir(target, { recursive: true });
    for (const fname of templateFiles) {
      const srcPath = path.join(templateDir, fname);
      const destPath = path.join(target, fname);
      if (fs.existsSync(srcPath)) {
        await fsp.copyFile(srcPath, destPath);
      }
    }
    // copy static folder if present in template
    const templateStatic = path.join(templateDir, 'static');
    if (fs.existsSync(templateStatic)) {
      await copyDir(templateStatic, path.join(target, 'static'));
    }
    await replaceInFile(path.join(target, 'package.json'), name);
    await replaceInFile(path.join(target, 'index.html'), name);

    // If the user has a `static` folder in their current working directory, copy its exact contents
    // into the new project's static folder so the scaffold includes the user's real assets.
    const cwdStatic = path.join(process.cwd(), 'static');
    const targetStatic = path.join(target, 'static');
    if (fs.existsSync(cwdStatic)) {
      await copyDir(cwdStatic, targetStatic);
      log('Copied static/ contents from current working directory into the new project.');
    }

    // If the template was packaged as a nested `template/` folder inside the package
    // (some install/publish flows add an extra level), flatten it so the generated
    // project has the files at the project root (index.html, scene1.js, etc.).
    const nestedTemplate = path.join(target, 'template');
    if (fs.existsSync(nestedTemplate)) {
      log('Detected nested template/ inside generated project — flattening to root...');
      const entries = await fsp.readdir(nestedTemplate, { withFileTypes: true });
      for (const entry of entries) {
        const srcPath = path.join(nestedTemplate, entry.name);
        const destPath = path.join(target, entry.name);
        // If destination exists, prefer the already-copied top-level file and remove the nested one.
        if (fs.existsSync(destPath)) {
          // remove nested copy
          await fsp.rm(srcPath, { recursive: true, force: true });
        } else {
          await fsp.rename(srcPath, destPath);
        }
      }
      // remove the now-empty nested template folder
      try { await fsp.rmdir(nestedTemplate, { recursive: true }); } catch (e) { /* ignore */ }
      log('Flattened nested template into project root.');
    }

    log('Project created at', target);

    // Optionally run `npm install` inside the generated project so node_modules
    // is created and the project is ready to run immediately after the command.
    if (!skipInstall) {
      const { spawnSync } = require('child_process');
      log('Running `npm install` in the new project (this may take a little while)...');
      const install = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install'], { cwd: target, stdio: 'inherit' });
      if (install.error || install.status !== 0) {
        console.error('`npm install` failed inside the new project. You can try running it manually:');
        console.error('  cd', name);
        console.error('  npm install');
      } else {
        log('npm install completed successfully.');
      }
    } else {
      log('Skipped automatic `npm install` (flag --no-install provided).');
    }

    console.log('\nNext steps:');
    console.log('  cd', name);
    console.log('  npm run dev');
    console.log('\nImportant: add your models into the new project:');
    console.log('  Place your main world model as:  static/mainModel.glb');
    console.log('  Place your player model as:      static/playerModel.glb');
    console.log('  Place your environment HDR as:   static/sky.hdr');
    console.log('\nIf you already have these files ready, the scaffold will attach the player model to the capsule and enable physics automatically.');
  }catch(err){
    console.error('Error creating project:', err);
    process.exit(1);
  }
}

main();
