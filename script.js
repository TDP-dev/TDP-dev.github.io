/* Portfolio site script. What's in here:
   1. switching between the 3D room and the simple view
   2. the room (camera, focus, nav)
   3. simple view stuff (scroll bar, current section, timeline)
   4. the supplier risk demo
   5. copy email button */

(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(sel, scope) { return (scope || document).querySelector(sel); }
  function $all(sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); }
  function isRoom() { return root.classList.contains('room-on'); }

  /* ---------- 2. The room ---------- */

  var room = $('#room');
  var world = $('#world');
  var tiltEl = $('#tilt');
  // the Home monitor has its own copy of the tilt and camera layers (see room.css)
  var monTilt = $('#monTilt');
  var monWorld = $('#monWorld');
  var monitor = $('#monitor');
  var perspNow = 800;
  var backBtn = $('#backBtn');
  var navLinks = $all('.site-nav a');
  var zones = $all('.zone');
  var screens = $all('.screen');
  var projects = $all('.project');

  var ZONE_ORDER = ['home', 'about', 'skills', 'projects', 'side', 'experience', 'contact'];
  var WALL_FOR = { home: 'none', projects: 'n', side: 'e', experience: 'e', contact: 's', about: 'w', skills: 'w' };
  var SPOT_FOR = {
    home: [0, 0], projects: [0, -640], side: [640, -380], experience: [640, 480],
    contact: [0, 640], about: [-640, 480], skills: [-640, -480]
  };
  // Which wall each project screen is on and how far along it.
  // "at" has to match the --lx value in index.html or the camera looks at the wrong spot.
  var PROJECTS = {
    asml:      { zone: 'projects', at: -546 },
    risk:      { zone: 'projects', at: -182 },
    sales:     { zone: 'projects', at: 182 },
    assistant: { zone: 'projects', at: 546 },
    game:    { zone: 'side', at: -620 },
    planner: { zone: 'side', at: -140 }
  };

  var current = { zone: 'home', project: null };
  var yawNow = 0;

  function isNarrow() { return window.innerWidth < 900; }

  // How big the Projects wall screens are and how far apart. On phones they are smaller and
  // closer together so all four fit in one look. Has to match room.css.
  function wallFit() { return isNarrow() ? { size: 0.6, spread: 0.94 } : { size: 0.74, spread: 1 }; }

  /* Camera position for each section. The room is 2000 x 2000 and 900 tall, with 0,0,0 in
     the middle. On big screens the camera sits a bit to the right of what it's looking at
     so the text panel has room on the right. */
  /* Keep y at 0 so every view is at the same height as Home (it looked off when the side
     views sat lower). On short screens the camera backs up instead so the title still fits. */
  function distanceFor(base) {
    // 84px = space for the top bar plus a little extra, since the mouse tilt moves things.
    var needed = 430 * perspective() / Math.max(120, window.innerHeight / 2 - 84);
    return Math.min(1800, Math.max(base, Math.round(needed)));
  }

  function cameraFor(zone, project) {
    var narrow = isNarrow();
    if (project) {
      var at = PROJECTS[project].at;
      if (PROJECTS[project].zone === 'side') {
        // right wall, so turn 90 degrees and back up along x
        return narrow
          ? { x: 150, y: 250, z: at, yaw: 90, dist: 850 }
          : { x: 200, y: 0, z: at + 265, yaw: 90, dist: 800 };
      }
      // Projects wall has four smaller screens, so the camera gets closer than on the side wall.
      // 650 and 610 are the distances that looked right for a screen at 0.74 size, so scale from there.
      var fit = wallFit();
      var k = fit.size / 0.74;
      at = at * fit.spread;
      // The top of a screen is 232 above the middle of the wall whatever its size, so the camera
      // height is worked out from that. Otherwise a smaller screen ends up under the top bar.
      var height = function (y) { return Math.round((232 + y) * k - 232); };
      return narrow
        ? { x: at, y: height(190), z: Math.round(650 * k) - 1000, yaw: 0, dist: Math.round(650 * k) }
        : { x: at + Math.round(200 * k), y: height(0), z: Math.round(610 * k) - 1000, yaw: 0, dist: Math.round(610 * k) };
    }
    if (narrow) {
      // Phones: lower the camera just enough that the wall title sits under the top bar.
      var phoneScale = perspective() / 1000;
      var drop = Math.max(0, Math.min(330, Math.round((window.innerHeight / 2 - 84) / phoneScale - 430)));
      switch (zone) {
        case 'projects':   return { x: 0, y: 100, z: 900, yaw: 0, dist: 1900 };
        case 'side':       return { x: -850, y: 100, z: -380, yaw: 90, dist: 1850 };
        case 'experience': return { x: 0, y: drop, z: 480, yaw: 90, dist: 1000 };
        case 'skills':     return { x: 0, y: drop, z: -480, yaw: -90, dist: 1000 };
        case 'contact':    return { x: 0, y: drop, z: 0, yaw: 180, dist: 1000 };
        case 'about':      return { x: 0, y: drop, z: 480, yaw: -90, dist: 1000 };
        default:           return { x: 0, y: 0, z: 560, yaw: 0, dist: 1560 };
      }
    }
    var d = distanceFor(1000);
    var dp = distanceFor(1150);
    switch (zone) {
      case 'projects':   return { x: 0, y: 0, z: dp - 1000, yaw: 0, dist: dp };
      // shifted over a bit so the side panel doesn't cover the wall art
      case 'side':       return { x: 1000 - dp, y: 0, z: -380, yaw: 90, dist: dp };
      case 'experience': return { x: 1000 - d, y: 0, z: 780, yaw: 90, dist: d };
      // these three look straight at the wall, panel goes in the middle
      case 'skills':     return { x: d - 1000, y: 0, z: -480, yaw: -90, dist: d };
      case 'about':      return { x: d - 1000, y: 0, z: 480, yaw: -90, dist: d };
      case 'contact':    return { x: 0, y: 0, z: 1000 - d, yaw: 180, dist: d };
      default:           return { x: 0, y: 0, z: 560, yaw: 0, dist: 1560 };
    }
  }

  function perspective() {
    return Math.round(0.6 * Math.max(window.innerWidth, window.innerHeight * 1.1));
  }

  // the room and the Home monitor always get the same tilt so they move together
  function setTilt(value) {
    tiltEl.style.transform = value;
    if (monTilt) { monTilt.style.transform = value; }
  }

  function moveCamera(cam, instant) {
    var p = perspective();
    // take the short way around, otherwise it spins 270 degrees sometimes
    var turn = ((cam.yaw - yawNow) % 360 + 540) % 360 - 180;
    yawNow += turn;
    room.style.setProperty('--persp', p + 'px');
    root.style.setProperty('--persp', p + 'px');
    if (p !== perspNow) { perspNow = p; setTilt(''); }
    var layers = monWorld ? [world, monWorld] : [world];
    var move = 'translateZ(' + p + 'px) rotateY(' + yawNow + 'deg) translate3d(' +
      (-cam.x) + 'px, ' + (-cam.y) + 'px, ' + (-cam.z) + 'px)';
    layers.forEach(function (layer) {
      if (instant) { layer.classList.add('no-glide'); }
      layer.style.transform = move;
    });
    if (instant) {
      void world.offsetWidth;
      layers.forEach(function (layer) { layer.classList.remove('no-glide'); });
    }
  }

  /* ---------- The Home monitor and its folding arm ----------
     Sizes here are in room units and have to match room.css. */
  var ARM = {
    upper: 300,       // upper arm length
    fore: 140,        // forearm length
    side: 30,         // how far the forearm sits to the side of the upper arm
    post: 60,         // ceiling down to the shoulder joint
    beam: 26,         // beam thickness
    drop: 30,         // wrist down to the top edge of the monitor
    reach: 34,        // wrist forward to the monitor
    mountX: 240,      // the ceiling mount sits this far to the right of the monitor...
    mountZ: -330      // ...and this far behind it
  };
  var armEl = $('#arm');
  var armBuilt = false;

  // one face of a box: a flat div, moved so its middle is at (x, y, z) and turned to face outward
  function armFace(parent, kind, w, h, x, y, z, turn) {
    var face = document.createElement('i');
    face.className = 'arm-part ' + kind;
    face.style.width = w + 'px';
    face.style.height = h + 'px';
    face.style.transform = 'translate3d(' + (x - w / 2) + 'px,' + (y - h / 2) + 'px,' + z + 'px) ' + turn;
    parent.appendChild(face);
    return face;
  }

  // a box from six faces. (x, y, z) is the corner with the smallest values.
  function armBox(parent, x, y, z, w, h, d) {
    var cx = x + w / 2, cy = y + h / 2, cz = z + d / 2;
    armFace(parent, 'is-side', w, h, cx, cy, z + d, '');
    armFace(parent, 'is-far', w, h, cx, cy, z, 'rotateY(180deg)');
    armFace(parent, 'is-side', d, h, x + w, cy, cz, 'rotateY(90deg)');
    armFace(parent, 'is-far', d, h, x, cy, cz, 'rotateY(-90deg)');
    armFace(parent, 'is-top', w, d, cx, y, cz, 'rotateX(90deg)');
    armFace(parent, 'is-bottom', w, d, cx, y + h, cz, 'rotateX(-90deg)');
  }

  // round caps on both sides of a joint
  function armJoint(parent, from, to) {
    armFace(parent, 'cap', 46, 46, 0, 0, to, '');
    armFace(parent, 'cap', 46, 46, 0, 0, from, 'rotateY(180deg)');
  }

  function buildArm() {
    if (armBuilt || !armEl) { return; }
    armBuilt = true;
    var t = ARM.beam;
    var link1 = $('.link-1', armEl), link2 = $('.link-2', armEl), head = $('.head', armEl);

    // ceiling plate and the short post down to the shoulder
    armFace(armEl, 'plate', 150, 150, 0, 3, 0, 'rotateX(-90deg)');
    armBox(armEl, -t / 2, 0, -t / 2, t, ARM.post, t);

    armBox(link1, 0, -t / 2, -t / 2, ARM.upper, t, t);
    armJoint(link1, -t / 2 - 4, t / 2 + 4);

    armBox(link2, 0, -t / 2, -t / 2, ARM.fore, t, t);
    armJoint(link2, -ARM.side - t / 2 - 4, t / 2 + 4);       // elbow pin goes through both beams

    // wrist joint, and the bracket from the wrist to the back of the monitor
    armJoint(head, -t / 2 - 4, t / 2 + 4);
    armBox(head, -32, -10, 0, 64, ARM.drop + 70, ARM.reach - 7);

    // back and edges of the monitor (the front is the Home card itself)
    ['mon-back', 'mon-edge edge-t', 'mon-edge edge-b', 'mon-edge edge-l', 'mon-edge edge-r'].forEach(function (kind) {
      var part = document.createElement('i');
      part.className = 'arm-part ' + kind;
      monitor.appendChild(part);
    });
  }

  /* Work out where the monitor hangs, how the arm has to bend to hold it there, and how far
     the nav circles move up under it. The monitor hangs as far from the Home camera as the
     perspective distance, so it shows at its real size (1 unit = 1 pixel) and the text stays sharp. */
  function placeHome() {
    var screen = $('#home .mon-face');
    var nav = $('.site-nav');
    if (!monitor || !armEl || !screen || !nav) { return; }
    buildArm();

    var height = window.innerHeight;
    var p = perspective();
    // On very wide screens "1 unit = 1 pixel" would put the monitor at the far wall,
    // so stop at -480 and let it show a little bigger instead.
    var monZ = Math.max(-480, 560 - p);
    var scale = p / (560 - monZ);
    monitor.style.setProperty('--mon-w', Math.min(640, (window.innerWidth - 32) / scale).toFixed(1) + 'px');

    var navStyle = window.getComputedStyle(nav);
    var navBottom = parseFloat(navStyle.bottom) || 126;
    var navScale = 1;
    try { navScale = new DOMMatrixReadOnly(navStyle.transform).a || 1; } catch (e) { navScale = 1; }
    var navHalf = 108 * navScale;                 // middle of the Home circle to the edge of the cluster
    var cardHeight = screen.offsetHeight * scale;
    var gap = 38;                                 // a bit extra because the mouse tilt moves the monitor
    var topBar = isNarrow() ? 96 : 100;           // leaves room above the monitor to see the arm
    var needed = cardHeight + gap + 2 * navHalf;
    var space = height - topBar - 14;
    // if the monitor and the circles both fit, center them together under the top bar
    var cardTop = needed <= space ? topBar + (space - needed) / 2 : Math.max(isNarrow() ? 56 : 14, height - 8 - needed);
    var navCenter = cardTop + cardHeight + gap + navHalf;
    root.style.setProperty('--nav-lift', Math.round(Math.max(0, (height - navBottom) - navCenter)) + 'px');

    // --- the arm ---
    // where the wrist has to be: just behind and above the top edge of the monitor
    var wristY = (cardTop - height / 2) / scale - ARM.drop;
    var wristZ = monZ - ARM.reach;
    var mountX = ARM.mountX, mountZ = wristZ + ARM.mountZ;
    // turn the arm to point from the mount at the wrist (allowing for the forearm sitting to the side)
    var across = Math.sqrt(ARM.mountX * ARM.mountX + ARM.mountZ * ARM.mountZ - ARM.side * ARM.side);
    var turn = Math.atan2(ARM.mountZ, -ARM.mountX) + Math.atan2(ARM.side, across);
    // then bend the two links to reach it. Shoulder is at (0, 0), wrist at (across, down).
    var down = wristY - (-450 + ARM.post);
    var far = Math.min(Math.sqrt(across * across + down * down), ARM.upper + ARM.fore - 1);
    var inner = Math.acos((ARM.upper * ARM.upper + far * far - ARM.fore * ARM.fore) / (2 * ARM.upper * far));
    var a1 = Math.max(-0.17, Math.atan2(down, across) - inner);      // elbow stays up by the ceiling
    var a2 = Math.atan2(down - ARM.upper * Math.sin(a1), across - ARM.upper * Math.cos(a1));
    var deg = 180 / Math.PI;
    armEl.style.setProperty('--arm-x', mountX + 'px');
    armEl.style.setProperty('--arm-z', mountZ.toFixed(1) + 'px');
    armEl.style.setProperty('--arm-turn', (turn * deg).toFixed(2) + 'deg');
    armEl.style.setProperty('--a1', (a1 * deg).toFixed(2) + 'deg');
    armEl.style.setProperty('--a2', (a2 * deg).toFixed(2) + 'deg');
  }

  /* About, Skills and Contact panels go right under the wall title. If the screen is too
     short for that, the panel moves up over the title and shows its own heading. */
  function placeCenterPanel(zone, cam) {
    var panel = $('#' + zone);
    root.classList.remove('wall-title-hidden');
    if (!panel || !panel.classList.contains('panel-center') || isNarrow()) { return; }
    var scale = perspective() / cam.dist;
    var titleBottom = window.innerHeight / 2 + (-430 + 136 - cam.y) * scale;
    var navSpace = parseFloat(window.getComputedStyle(root).getPropertyValue('--nav-space')) || 236;
    var floor = window.innerHeight - navSpace;
    var top = Math.round(titleBottom + 18);
    if (top + panel.scrollHeight + 2 > floor) {
      // add the heading first, THEN measure. Doing it the other way round clipped the panel.
      root.classList.add('wall-title-hidden');
      top = Math.max(70, floor - panel.scrollHeight - 2);
    }
    root.style.setProperty('--center-top', top + 'px');
  }

  function go(zone, project, options) {
    options = options || {};
    if (ZONE_ORDER.indexOf(zone) === -1) { zone = 'home'; }
    if (!PROJECTS.hasOwnProperty(project)) { project = null; }
    if (project) { zone = PROJECTS[project].zone; }
    current.zone = zone;
    current.project = project;
    if (!isRoom()) { return; }

    root.setAttribute('data-zone', zone);
    root.setAttribute('data-wall', WALL_FOR[zone]);
    if (project) { root.setAttribute('data-project', project); } else { root.removeAttribute('data-project'); }

    var spot = SPOT_FOR[zone];
    // floor is drawn at 1/4 size, so divide by 4
    room.style.setProperty('--spot-x', (spot[0] / 4) + 'px');
    room.style.setProperty('--spot-y', (spot[1] / 4) + 'px');

    zones.forEach(function (el) {
      var name = el.getAttribute('data-zone');
      var hasScreens = name === 'projects' || name === 'side';
      var open = name === zone && (!hasScreens || !!project);
      el.classList.toggle('is-open', open);
    });
    projects.forEach(function (el) { el.classList.toggle('is-active', el.getAttribute('data-project') === project); });
    screens.forEach(function (el) { el.classList.toggle('is-active', el.getAttribute('data-project') === project); });
    navLinks.forEach(function (a) {
      var name = a.getAttribute('data-go');
      var here = name === zone;
      a.classList.toggle('is-current', here);
      // the circle for the section you're in turns into the Back button
      if (here && name !== 'home') { a.setAttribute('aria-label', 'Back to home'); }
      else { a.removeAttribute('aria-label'); }
    });

    backBtn.textContent = zone === 'side' ? 'Back to side projects' : 'Back to all projects';

    var cam = cameraFor(zone, project);
    placeCenterPanel(zone, cam);
    placeHome();
    moveCamera(cam, options.instant);

    if (options.focus) {
      var target = null;
      if (project) { target = $('#project-' + project + ' h3'); }
      else if (zone === 'projects' || zone === 'side') { target = $('#picker button[data-home="' + zone + '"]'); }
      else if (zone !== 'home') { target = $('#' + zone + ' h2'); }
      if (target) {
        var panel = target.closest('.section');
        if (panel) { panel.scrollTop = 0; }
        window.setTimeout(function () {
          try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
        }, reduceMotion ? 0 : 650);
      }
    }
  }

  /* ---------- Going into a project page and coming back ---------- */

  var leaving = false;

  // camera pressed right up against a project's screen, aimed at the picture part
  function closeUpFor(project) {
    var at = PROJECTS[project].at;
    if (PROJECTS[project].zone === 'side') { return { x: 880, y: -137, z: at, yaw: 90 }; }
    // aim at the middle of the picture (190 tall, starting 232 above the middle of the wall)
    var fit = wallFit();
    return { x: at * fit.spread, y: Math.round(95 * fit.size - 232), z: Math.round(120 * fit.size / 0.74) - 1000, yaw: 0 };
  }

  // fly into the screen, fade to the dark screen, then load the project page
  function enterProject(project, url) {
    if (leaving) { return; }
    leaving = true;
    var flyIn = isRoom() && PROJECTS.hasOwnProperty(project);
    if (flyIn) {
      if (current.project !== project) { go('home', project); }
      root.classList.add('is-entering');
      setTilt('');
      moveCamera(closeUpFor(project));
    }
    window.setTimeout(function () { root.classList.add('is-leaving'); }, flyIn ? 780 : 0);
    window.setTimeout(function () { window.location.href = url; }, flyIn ? 1320 : 520);
  }

  // If someone uses the browser's Back button, the page can come back frozen mid-animation.
  // Put everything back to normal when that happens.
  window.addEventListener('pageshow', function (event) {
    if (!event.persisted) { return; }
    leaving = false;
    root.classList.remove('is-entering', 'is-leaving', 'is-arriving');
    if (isRoom()) { go(current.zone, current.project, { instant: true }); }
  });

  function goBack() {
    if (current.project) { go(PROJECTS[current.project].zone, null, { focus: true }); }
    else { go('home'); }
  }

  // one click handler for all the nav (works for both views)
  document.addEventListener('click', function (event) {
    var enterLink = event.target.closest('a[data-enter]');
    if (enterLink) {
      // ctrl/cmd/shift clicks should still open a new tab like any link
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reduceMotion) { return; }
      event.preventDefault();
      enterProject(enterLink.getAttribute('data-enter'), enterLink.href);
      return;
    }
    var projectBtn = event.target.closest('button[data-project]');
    if (projectBtn) {
      var picked = projectBtn.getAttribute('data-project');
      var pageLink = $('a[data-enter="' + picked + '"]');
      // clicking a wall screen that's already open goes into the project (if it has a page)
      if (projectBtn.classList.contains('screen') && current.project === picked && pageLink && !reduceMotion) {
        enterProject(picked, pageLink.href);
        return;
      }
      go('home', picked, { focus: true });
      return;
    }
    var mover = event.target.closest('[data-go]');
    if (!mover) { return; }
    var zone = mover.getAttribute('data-go');
    if (isRoom()) {
      event.preventDefault();
      var isCircle = !!mover.closest('.site-nav');
      if (isCircle && zone !== 'home' && zone === current.zone) { goBack(); }
      else { go(zone, null, { focus: true }); }
    } else if (mover.tagName === 'A') {
      var section = $('#' + zone);
      if (section) {
        event.preventDefault();
        section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }
    }
  });

  backBtn.addEventListener('click', goBack);

  document.addEventListener('keydown', function (event) {
    if (!isRoom() || event.altKey || event.ctrlKey || event.metaKey) { return; }
    if (event.key === 'Escape') { goBack(); return; }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') { return; }
    var tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { return; }
    var step = event.key === 'ArrowRight' ? 1 : -1;
    var index = (ZONE_ORDER.indexOf(current.zone) + step + ZONE_ORDER.length) % ZONE_ORDER.length;
    go(ZONE_ORDER[index], null, { focus: false });
  });

  // small tilt that follows the mouse (skipped on touch screens)
  var canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (canHover && !reduceMotion) {
    var tiltQueued = false;
    var tiltX = 0;
    var tiltY = 0;
    window.addEventListener('pointermove', function (event) {
      if (!isRoom() || leaving || root.classList.contains('lite')) { return; }
      tiltY = (event.clientX / window.innerWidth - 0.5) * 5;
      tiltX = (event.clientY / window.innerHeight - 0.5) * -3.5;
      if (tiltQueued) { return; }
      tiltQueued = true;
      window.requestAnimationFrame(function () {
        tiltQueued = false;
        // set it directly on the element instead of through a CSS variable, less work for the browser
        setTilt('translateZ(' + perspNow + 'px) rotateX(' + tiltX.toFixed(2) + 'deg) rotateY(' + tiltY.toFixed(2) + 'deg) translateZ(' + (-perspNow) + 'px)');
      });
    });
  }

  window.addEventListener('resize', function () {
    if (!isRoom()) { return; }
    var cam = cameraFor(current.zone, current.project);
    placeCenterPanel(current.zone, cam);
    paintSurfaces();     // only repaints if the window got big enough to need sharper pictures
    // re-aim the arm without animating it, otherwise it waves around while you drag the window edge
    if (armEl) { armEl.classList.add('no-swing'); }
    placeHome();
    moveCamera(cam, true);
    if (armEl) { void armEl.offsetWidth; armEl.classList.remove('no-swing'); }
  });
  // the monitor's height changes once the web fonts load, so measure again then
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { if (isRoom()) { placeHome(); } });
  }

  /* ---------- Walls, floor and ceiling ----------
     These are painted once onto <canvas> elements instead of using CSS backgrounds.
     The reason: with CSS backgrounds the browser re-paints each wall in tiles every time the
     camera zooms, and when it can't keep up (big screens, fast mouse moves) whole chunks of
     the wall go missing for a moment. A canvas is just a picture the graphics card stretches,
     so there is nothing to re-paint. The drawing below copies the old CSS backgrounds. */
  var skinScale = 0;

  function skinCanvas(holder, w, h, k) {
    var canvas = holder.querySelector('canvas.skin');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'skin';
      canvas.setAttribute('aria-hidden', 'true');
      holder.insertBefore(canvas, holder.firstChild);
    }
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(h * k);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(k, 0, 0, k, 0, 0);     // draw in the same units as the CSS (498 x 224 etc.)
    return ctx;
  }

  function fillWith(ctx, style, x, y, w, h) { ctx.fillStyle = style; ctx.fillRect(x, y, w, h); }

  function fade(ctx, x0, y0, x1, y1, stops) {
    var g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(function (stop) { g.addColorStop(stop[0], stop[1]); });
    return g;
  }

  function glow(ctx, size, color, clear, reach) {
    var g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, color);
    g.addColorStop(reach, clear);
    g.addColorStop(1, clear);
    return g;
  }

  function paintWall(holder, k) {
    var w = 498, h = 224;
    var ctx = skinCanvas(holder, w, h, k);
    fillWith(ctx, '#040C1E', 0, 0, w, h);
    // faint vertical lines
    ctx.fillStyle = 'rgba(125, 184, 255, 0.1)';
    for (var x = 0; x < w; x += 62.25) { ctx.fillRect(x, 0, 1, h); }
    // the line near the bottom and the tint under it
    fillWith(ctx, 'rgba(125, 184, 255, 0.16)', 0, h * 0.794, w, h * 0.006);
    fillWith(ctx, 'rgba(47, 107, 255, 0.07)', 0, h * 0.8, w, h * 0.2);
    // dark at the top, blue at the bottom
    fillWith(ctx, fade(ctx, 0, 0, 0, h, [[0, 'rgba(2, 4, 10, 0.92)'], [0.44, 'rgba(7, 26, 61, 0)'], [1, 'rgba(47, 107, 255, 0.3)']]), 0, 0, w, h);
    // dark edges (was an inset box-shadow): a frame drawn just outside the canvas casts its shadow inward
    ctx.save();
    ctx.shadowColor = 'rgba(2, 4, 10, 0.9)';
    ctx.shadowBlur = 42 * k;
    ctx.fillStyle = '#02040A';
    ctx.beginPath();
    ctx.rect(-200, -200, w + 400, h + 400);
    ctx.rect(0, 0, w, h);
    ctx.fill('evenodd');
    ctx.restore();
  }

  function paintFloor(holder, k) {
    var size = 498;
    var ctx = skinCanvas(holder, size, size, k);
    fillWith(ctx, '#02040A', 0, 0, size, size);
    ctx.fillStyle = 'rgba(125, 184, 255, 0.2)';
    for (var i = 0; i < size; i += 25) {
      ctx.fillRect(i, 0, 1, size);                 // lines going away from you
      ctx.fillRect(0, size - 1 - i, size, 1);      // lines going across (CSS counted these from the bottom)
    }
    fillWith(ctx, glow(ctx, size, 'rgba(47, 107, 255, 0.3)', 'rgba(47, 107, 255, 0)', 0.72), 0, 0, size, size);
  }

  function paintCeiling(holder, k) {
    var size = 498;
    var ctx = skinCanvas(holder, size, size, k);
    fillWith(ctx, '#02040A', 0, 0, size, size);
    ctx.fillStyle = 'rgba(125, 184, 255, 0.07)';
    for (var i = 0; i < size; i += 62.25) {
      ctx.fillRect(i, 0, 1, size);
      ctx.fillRect(0, size - 1 - i, size, 1);
    }
    fillWith(ctx, glow(ctx, size, 'rgba(47, 107, 255, 0.26)', 'rgba(47, 107, 255, 0)', 0.7), 0, 0, size, size);
    // the two light strips
    ctx.fillStyle = 'rgba(125, 184, 255, 0.5)';
    ctx.fillRect(size * 0.3, 0, size * 0.01, size);
    ctx.fillRect(size * 0.69, 0, size * 0.01, size);
  }

  function paintSurfaces() {
    if (!document.createElement('canvas').getContext) { return; }      // very old browser: keep the CSS backgrounds
    // Sharper pictures on bigger or high-DPI screens, but never bigger than 1992px so memory stays small.
    var most = isNarrow() ? 3 : 4;               // phones get slightly smaller pictures to save memory
    var want = Math.max(2, Math.min(most, Math.ceil(4 * perspective() / 1150 * (window.devicePixelRatio || 1))));
    if (want === skinScale) { return; }
    skinScale = want;
    $all('.wall').forEach(function (wall) { paintWall(wall, want); });
    paintFloor($('.floor'), want);
    paintCeiling($('.ceiling'), want);
    root.classList.add('skinned');
  }

  /* ---------- Room details ----------
     The decorations get built here so index.html isn't full of empty divs.
     Their styles are in room.css under "Room details". */

  function piece(className, vars) {
    var node = document.createElement(className === 'i' ? 'i' : 'div');
    if (className !== 'i') { node.className = className; }
    Object.keys(vars || {}).forEach(function (key) { node.style.setProperty(key, vars[key]); });
    return node;
  }

  function buildRoomDetails() {
    paintSurfaces();
    if (!world || world.getAttribute('data-built')) { return; }
    world.setAttribute('data-built', 'yes');
    var finWidths = ['46%', '82%', '64%', '100%', '58%', '90%', '40%', '74%', '96%', '52%', '70%', '34%'];

    ['n', 'e', 's', 'w'].forEach(function (side) {
      var wall = piece('dc dc-wall dc-' + side);
      wall.appendChild(piece('strip strip-top'));
      wall.appendChild(piece('strip strip-base'));
      wall.appendChild(piece('column column-l'));
      wall.appendChild(piece('column column-r'));
      if (side === 'n' || side === 's') {
        [-830, 830].forEach(function (x) {
          var fin = piece('fin', { '--lx': x + 'px' });
          finWidths.forEach(function (width, i) { fin.appendChild(piece('i', { '--w': width, '--i': i })); });
          wall.appendChild(fin);
        });
      }
      if (side === 'w') { wall.appendChild(piece('divider', { '--lx': '0px' })); }
      if (side === 'e') { wall.appendChild(piece('divider', { '--lx': '118px' })); }
      world.appendChild(wall);
    });

    // Click areas for the walls, in narrow pieces (styles: .wall-hit in room.css).
    // Chrome can't work out what was clicked on a flat surface that runs past the camera, with
    // part of it behind you. The wall beside you always does that, so clicking it did nothing.
    // With narrow pieces, the only one that still runs past the camera is right next to you,
    // out of view. Every piece you can see is in front of you and clicks fine.
    // They go into the page right after the walls, before the screens and titles. Anything later
    // in the page wins a click when two things overlap, and the screens have to win.
    var wallGoes = { n: ['projects', 'projects'], e: ['side', 'experience'], s: ['contact', 'contact'], w: ['about', 'skills'] };
    var wallTurn = { n: 0, e: -90, s: 180, w: 90 };
    var walls = $all('.wall', world);
    var afterWalls = walls.length ? walls[walls.length - 1].nextSibling : null;
    Object.keys(wallGoes).forEach(function (side) {
      for (var x = -1000; x < 1000; x += 125) {
        var hit = piece('wall-hit');
        hit.setAttribute('data-go', wallGoes[side][x < 0 ? 0 : 1]);
        hit.style.transform = 'rotateY(' + wallTurn[side] + 'deg) translate3d(' + x + 'px, -450px, -999px)';
        world.insertBefore(hit, afterWalls);
      }
    });

    // floor: emblem, the turning ring, and a lane + pad for each section
    var floor = piece('dc dc-floor');
    var emblem = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    emblem.setAttribute('class', 'emblem');
    emblem.setAttribute('viewBox', '-330 -330 660 660');
    emblem.innerHTML =
      '<circle r="322" fill="none" stroke="#7DB8FF" stroke-opacity=".8" stroke-width="5"/>' +
      '<circle r="205" fill="none" stroke="#7DB8FF" stroke-opacity=".45" stroke-width="3"/>' +
      '<circle r="120" fill="#2F6BFF" fill-opacity=".16" stroke="#A9CBFF" stroke-width="4"/>' +
      '<circle r="14" fill="#EEF3FB"/>';
    floor.appendChild(emblem);
    floor.appendChild(piece('emblem-spin'));
    // where each section meets the floor (x = across the room, y = toward the back)
    var stops = { projects: [0, -930], contact: [0, 930], skills: [-930, -480], about: [-930, 480], side: [930, -380], experience: [930, 480] };
    Object.keys(stops).forEach(function (zone) {
      var x = stops[zone][0];
      var y = stops[zone][1];
      var length = Math.sqrt(x * x + y * y) - 345 - 80;
      var lane = piece('lane', { '--len': Math.round(length) + 'px', '--turn': (Math.atan2(y, x) * 180 / Math.PI).toFixed(2) + 'deg' });
      lane.setAttribute('data-zone', zone);
      floor.appendChild(lane);
      floor.appendChild(piece('pad', { '--px': x + 'px', '--py': y + 'px' }));
    });
    world.appendChild(floor);

    // ceiling halo
    var ceiling = piece('dc dc-ceil');
    ceiling.appendChild(piece('halo'));
    ceiling.appendChild(piece('halo-inner'));
    world.appendChild(ceiling);

    // floating cubes in the front corners, out of the way of the screens
    [[-925, -925], [925, -925]].forEach(function (corner, n) {
      var beacon = piece('beacon', { '--bx': corner[0] + 'px', '--by': '-30px', '--bz': corner[1] + 'px' });
      var cube = piece('cube', { '--delay': (n * -9) + 's' });
      for (var f = 0; f < 6; f += 1) { cube.appendChild(piece('i')); }
      beacon.appendChild(cube);
      world.appendChild(beacon);
    });
  }

  /* ---------- 1. Switching views ---------- */

  var viewToggle = $('#viewToggle');

  function labelToggle() {
    viewToggle.textContent = isRoom() ? 'Simple view' : '3D room';
  }

  function setView(wantRoom, remember) {
    root.classList.toggle('room-on', wantRoom);
    if (!wantRoom) { root.classList.remove('wall-title-hidden'); }
    labelToggle();
    if (remember) {
      try { window.localStorage.setItem('tp-view', wantRoom ? 'room' : 'simple'); } catch (e) { /* fine if this fails, it just won't remember */ }
    }
    if (wantRoom) {
      buildRoomDetails();
      window.scrollTo(0, 0);
      go(current.zone, current.project, { instant: true });
    } else {
      root.removeAttribute('data-zone');
      root.removeAttribute('data-wall');
      root.removeAttribute('data-project');
      zones.forEach(function (el) { el.classList.remove('is-open'); });
      navLinks.forEach(function (a) { a.removeAttribute('aria-label'); });
      var section = $('#' + current.zone);
      if (section && current.zone !== 'home') { section.scrollIntoView({ block: 'start' }); }
      requestScroll();
    }
  }

  /* Check the frame rate for the first couple of seconds. If it's slow, turn off the extra
     motion (flickers, cubes, tilt, blur). Looks the same, just less going on. */
  function watchFrameRate() {
    if (reduceMotion || !window.requestAnimationFrame) { return; }
    var frames = 0;
    var start = 0;
    function tick(now) {
      if (!isRoom() || document.visibilityState !== 'visible') { return; }
      if (!start) { start = now; }
      frames += 1;
      if (now - start < 3000) { window.requestAnimationFrame(tick); return; }
      if (frames / ((now - start) / 1000) < 40) { root.classList.add('lite'); setTilt(''); }
    }
    window.setTimeout(function () { window.requestAnimationFrame(tick); }, 1500);
  }

  viewToggle.addEventListener('click', function () { setView(!isRoom(), true); });
  labelToggle();

  // ?back=sales means they just came back from that project's page
  var backMatch = /[?&]back=([a-z]+)/.exec(window.location.search);
  var cameFrom = backMatch && PROJECTS.hasOwnProperty(backMatch[1]) ? backMatch[1] : null;
  if (backMatch && window.history.replaceState) {
    // clean the address so a refresh doesn't replay the animation
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  }

  // Run something once a frame has really been drawn on screen (plus `wait` more milliseconds
  // if given). The timer is a backup because requestAnimationFrame doesn't fire in a background
  // tab, and the dark screen must never get stuck.
  function afterFirstFrame(run, wait) {
    var done = false;
    function once() { if (!done) { done = true; run(); } }
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        if (wait) { window.setTimeout(once, wait); } else { once(); }
      });
    });
    window.setTimeout(once, document.visibilityState === 'hidden' ? 150 : 1000);
  }

  function fadeIn() {
    afterFirstFrame(function () { root.classList.remove('is-arriving'); });
  }

  if (isRoom()) {
    buildRoomDetails();
    watchFrameRate();
    var startZone = window.location.hash.replace('#', '');
    if (cameFrom) {
      // Coming back from a project page: start pressed up against the screen they went into,
      // then pull back out to the project view.
      // The room gets drawn once from the normal spot first, while the dark screen still covers it.
      // If the very first draw is the close-up, Chrome paints every wall screen at close-up size
      // and keeps them that big. That uses up its picture memory and screens start flashing in
      // and out when the mouse moves over them.
      go('home', cameFrom, { instant: true });
      afterFirstFrame(function () {
        moveCamera(closeUpFor(cameFrom), true);
        afterFirstFrame(function () {
          root.classList.remove('is-arriving');
          moveCamera(cameraFor(current.zone, current.project));
        });
      }, 120);
    } else if (ZONE_ORDER.indexOf(startZone) > 0) {
      go(startZone, null, { instant: true });
    } else {
      // little glide in from the back when the page opens
      moveCamera({ x: 0, y: 0, z: 940, yaw: 0 }, true);
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () { go('home'); });
      });
    }
    // coming back from a project lifts the dark screen itself, a moment later (see above)
    if (!cameFrom) { fadeIn(); }
  } else {
    if (cameFrom) {
      current.zone = PROJECTS[cameFrom].zone;
      var cameFromCard = $('#project-' + cameFrom);
      if (cameFromCard) { cameFromCard.scrollIntoView({ block: 'center' }); }
    }
    fadeIn();
  }

  /* ---------- 3. The simple view ---------- */

  var timeline = $('#timeline');
  var jobs = $all('.job');
  var ticking = false;

  function onScroll() {
    ticking = false;
    if (isRoom()) { return; }
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var y = window.pageYOffset || doc.scrollTop || 0;
    root.style.setProperty('--scroll', max > 0 ? Math.min(1, y / max).toFixed(4) : 0);

    if (timeline) {
      var rect = timeline.getBoundingClientRect();
      var mark = window.innerHeight * 0.62;
      var fill = Math.max(0, Math.min(1, (mark - rect.top) / rect.height));
      timeline.style.setProperty('--fill', fill.toFixed(4));
      jobs.forEach(function (job) {
        job.classList.toggle('is-reached', job.getBoundingClientRect().top < mark);
      });
    }
  }

  function requestScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(onScroll);
    }
  }

  window.addEventListener('scroll', requestScroll, { passive: true });
  window.addEventListener('resize', requestScroll);
  onScroll();

  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      if (isRoom()) { return; }
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) { return; }
        var name = entry.target.getAttribute('data-zone');
        current.zone = name;
        current.project = null;
        navLinks.forEach(function (a) { a.classList.toggle('is-current', a.getAttribute('data-go') === name); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    zones.forEach(function (el) { spy.observe(el); });
  }

  var revealEls = $all('.reveal, .section-title');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var revealer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          revealer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(function (el) { revealer.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- 4. Supplier risk replay ---------- */

  var QUEUE = [
    { name: 'Verro Cabling', scores: [5, 3, 4] },
    { name: 'Kestrel Motion', scores: [1, 2, 2] },
    { name: 'Ostrava Castings', scores: [4, 3, 3] },
    { name: 'Lumen Vacuum Systems', scores: [3, 3, 2] },
    { name: 'Pell and Marsh Tooling', scores: [5, 4, 5] }
  ];
  var TIERS = {
    low: { label: 'Low', cls: 'tier-low' },
    mod: { label: 'Moderate', cls: 'tier-mod' },
    high: { label: 'High', cls: 'tier-high' },
    crit: { label: 'Critical', cls: 'tier-crit' }
  };
  var STEP_TEXT = [
    ' fills in the supplier assessment form.',
    ': the automated flow picks up the answers.',
    ': the AI grades overall, ESG and operational risk.',
    ' lands on the dashboard.'
  ];

  function tierFor(scores) {
    var top = Math.max.apply(null, scores);
    if (top >= 5) { return 'crit'; }
    if (top === 4) { return 'high'; }
    if (top === 3) { return 'mod'; }
    return 'low';
  }

  function restart(el, cls) {
    if (!el) { return; }
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function wait(ms) {
    return new Promise(function (resolve) { window.setTimeout(resolve, reduceMotion ? 0 : ms); });
  }

  var runBtn = $('#demoRun');
  var steps = $all('.pipe-step');
  var pipeTrack = $('.pipe-track');
  var statusEl = $('#demoStatus');
  var boardBody = $('#boardBody');
  var queueIndex = 0;
  var scored = 3;

  function addRow(supplier, tierKey) {
    var tier = TIERS[tierKey];
    var tr = document.createElement('tr');
    tr.className = 'is-new';

    var nameCell = document.createElement('td');
    nameCell.textContent = supplier.name;
    if (tierKey === 'crit') {
      var flag = document.createElement('span');
      flag.className = 'flag';
      flag.textContent = 'Flagged for executive review';
      nameCell.appendChild(flag);
    }
    tr.appendChild(nameCell);

    supplier.scores.forEach(function (score) {
      var td = document.createElement('td');
      td.textContent = score;
      tr.appendChild(td);
    });

    var tierCell = document.createElement('td');
    var pill = document.createElement('span');
    pill.className = 'tier ' + tier.cls;
    pill.textContent = tier.label;
    tierCell.appendChild(pill);
    tr.appendChild(tierCell);

    boardBody.insertBefore(tr, boardBody.firstChild);

    var counter = $('[data-count="' + tierKey + '"]');
    if (counter) {
      counter.textContent = parseInt(counter.textContent, 10) + 1;
      restart(counter.parentNode, 'is-bump');
    }
  }

  function runDemo() {
    if (queueIndex >= QUEUE.length) { return; }
    var supplier = QUEUE[queueIndex];
    queueIndex += 1;
    runBtn.disabled = true;
    steps.forEach(function (s) { s.classList.remove('is-active', 'is-done'); });
    pipeTrack.style.setProperty('--pipe', 0);

    var chain = Promise.resolve();
    steps.forEach(function (step, i) {
      chain = chain.then(function () {
        if (i > 0) {
          steps[i - 1].classList.remove('is-active');
          steps[i - 1].classList.add('is-done');
        }
        step.classList.add('is-active');
        pipeTrack.style.setProperty('--pipe', ((i + 1) / steps.length).toFixed(2));
        statusEl.textContent = supplier.name + STEP_TEXT[i];
        return wait(780);
      });
    });

    chain.then(function () {
      var last = steps[steps.length - 1];
      last.classList.remove('is-active');
      last.classList.add('is-done');

      var tierKey = tierFor(supplier.scores);
      addRow(supplier, tierKey);
      scored += 1;
      statusEl.textContent = supplier.name + ' is rated ' + TIERS[tierKey].label + ' risk.' +
        (tierKey === 'crit' ? ' Critical suppliers are flagged for executive review.' : '') +
        ' ' + scored + ' suppliers scored.';

      if (queueIndex >= QUEUE.length) {
        runBtn.textContent = 'All samples sent';
      } else {
        runBtn.disabled = false;
        runBtn.textContent = 'Send another supplier';
      }
    });
  }

  if (runBtn) { runBtn.addEventListener('click', runDemo); }

  /* ---------- 5. Copy email button ---------- */

  var copyBtn = $('#copyMail');
  var mailText = $('#mailText');
  if (copyBtn && mailText) {
    copyBtn.addEventListener('click', function () {
      var address = mailText.textContent.trim();
      var done = function () {
        copyBtn.textContent = 'Email copied';
        window.setTimeout(function () { copyBtn.textContent = 'Copy email'; }, 2200);
      };
      var fallback = function () {
        var range = document.createRange();
        range.selectNodeContents(mailText);
        var selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        copyBtn.textContent = 'Email selected, press Ctrl+C';
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(address).then(done, fallback);
        } else {
          fallback();
        }
      } catch (e) {
        fallback();
      }
    });
  }
})();
