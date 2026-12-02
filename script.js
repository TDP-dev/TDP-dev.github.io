/* Tim Pata portfolio
   1. Switching between the 3D room and the simple view
   2. The room: camera, focus and controls
   3. The simple view: scroll progress, current section, timeline, reveals
   4. Supplier risk replay
   5. Copy email button */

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
  /* Each project screen: which section it belongs to, and how far along its wall it hangs
     (measured from the middle of the wall, matching --lx in index.html). */
  var PROJECTS = {
    asml:    { zone: 'projects', at: -490 },
    sales:   { zone: 'projects', at: 0 },
    housing: { zone: 'projects', at: 490 },
    game:    { zone: 'side', at: -620 }
  };

  var current = { zone: 'home', project: null };
  var yawNow = 0;

  function isNarrow() { return window.innerWidth < 900; }

  /* Where the camera stands for each stop. The room is 2000 wide, 2000 deep and 900 tall,
     measured from its center. On wide screens the camera stands a little to the right of
     what it is looking at, which leaves the right side of the screen free for the panel. */
  /* The camera always stays at the same eye level as the Home view (y = 0), so moving between
     walls is a level turn and glide. Wall titles hang near the top of each wall; on short, wide
     screens the camera simply stands a little further back so the title still fits. */
  function distanceFor(base) {
    // 84px keeps the title clear of the top bar, with room for the slight mouse tilt.
    var needed = 430 * perspective() / Math.max(120, window.innerHeight / 2 - 84);
    return Math.min(1800, Math.max(base, Math.round(needed)));
  }

  function cameraFor(zone, project) {
    var narrow = isNarrow();
    if (project) {
      var at = PROJECTS[project].at;
      if (PROJECTS[project].zone === 'side') {
        // Screens on the right-hand wall: the camera faces east and stands back along x.
        return narrow
          ? { x: 150, y: 250, z: at, yaw: 90, dist: 850 }
          : { x: 200, y: 0, z: at + 265, yaw: 90, dist: 800 };
      }
      return narrow
        ? { x: at, y: 250, z: -150, yaw: 0, dist: 850 }
        : { x: at + 265, y: 0, z: -200, yaw: 0, dist: 800 };
    }
    if (narrow) {
      // Phones use a simpler room: the camera drops just enough to put the wall's title
      // below the top bar, so the wall shows above the content sheet.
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
      // Experience stands a little to the right of its wall art, leaving room for the side panel.
      case 'side':       return { x: 1000 - dp, y: 0, z: -380, yaw: 90, dist: dp };
      case 'experience': return { x: 1000 - d, y: 0, z: 780, yaw: 90, dist: d };
      // About, Skills and Contact face their wall head-on, with the panel in the middle of the screen.
      case 'skills':     return { x: d - 1000, y: 0, z: -480, yaw: -90, dist: d };
      case 'about':      return { x: d - 1000, y: 0, z: 480, yaw: -90, dist: d };
      case 'contact':    return { x: 0, y: 0, z: 1000 - d, yaw: 180, dist: d };
      default:           return { x: 0, y: 0, z: 560, yaw: 0, dist: 1560 };
    }
  }

  function perspective() {
    return Math.round(0.6 * Math.max(window.innerWidth, window.innerHeight * 1.1));
  }

  function moveCamera(cam, instant) {
    var p = perspective();
    // Turn the short way round instead of spinning past three walls.
    var turn = ((cam.yaw - yawNow) % 360 + 540) % 360 - 180;
    yawNow += turn;
    room.style.setProperty('--persp', p + 'px');
    if (p !== perspNow) { perspNow = p; tiltEl.style.transform = ''; }
    if (instant) { world.classList.add('no-glide'); }
    world.style.transform = 'translateZ(' + p + 'px) rotateY(' + yawNow + 'deg) translate3d(' +
      (-cam.x) + 'px, ' + (-cam.y) + 'px, ' + (-cam.z) + 'px)';
    if (instant) {
      void world.offsetWidth;
      world.classList.remove('no-glide');
    }
  }

  /* About, Skills and Contact open in the middle of the screen, just under the wall's title.
     If the screen is too short for that, the panel slides up over the title and shows its own. */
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
      // Show the panel's own heading first, then measure again with it in place.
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
    // The floor is drawn at quarter size, so its light moves a quarter of the distance.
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
      // The circle for the section you are in becomes a back arrow.
      if (here && name !== 'home') { a.setAttribute('aria-label', 'Back to home'); }
      else { a.removeAttribute('aria-label'); }
    });

    backBtn.textContent = zone === 'side' ? 'Back to side projects' : 'Back to all projects';

    var cam = cameraFor(zone, project);
    placeCenterPanel(zone, cam);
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

  function goBack() {
    if (current.project) { go(PROJECTS[current.project].zone, null, { focus: true }); }
    else { go('home'); }
  }

  // One click handler for everything that moves the camera or scrolls the simple view.
  document.addEventListener('click', function (event) {
    var projectBtn = event.target.closest('button[data-project]');
    if (projectBtn) {
      go('home', projectBtn.getAttribute('data-project'), { focus: true });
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

  // A slight head movement that follows the mouse, on devices that have one.
  var canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (canHover && !reduceMotion) {
    var tiltQueued = false;
    var tiltX = 0;
    var tiltY = 0;
    window.addEventListener('pointermove', function (event) {
      if (!isRoom() || root.classList.contains('lite')) { return; }
      tiltY = (event.clientX / window.innerWidth - 0.5) * 5;
      tiltX = (event.clientY / window.innerHeight - 0.5) * -3.5;
      if (tiltQueued) { return; }
      tiltQueued = true;
      window.requestAnimationFrame(function () {
        tiltQueued = false;
        // Set the transform straight on the one element, so the browser has nothing else to restyle.
        tiltEl.style.transform = 'translateZ(' + perspNow + 'px) rotateX(' + tiltX.toFixed(2) + 'deg) rotateY(' + tiltY.toFixed(2) + 'deg) translateZ(' + (-perspNow) + 'px)';
      });
    });
  }

  window.addEventListener('resize', function () {
    if (!isRoom()) { return; }
    var cam = cameraFor(current.zone, current.project);
    placeCenterPanel(current.zone, cam);
    moveCamera(cam, true);
  });

  /* ---------- Room details ----------
     The decorative parts of the room are built here so index.html stays short.
     Styles for each piece are in room.css under "Room details". */

  function piece(className, vars) {
    var node = document.createElement(className === 'i' ? 'i' : 'div');
    if (className !== 'i') { node.className = className; }
    Object.keys(vars || {}).forEach(function (key) { node.style.setProperty(key, vars[key]); });
    return node;
  }

  function buildRoomDetails() {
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

    // Floor: emblem, a slowly turning ring, and a lane with a landing pad for each section.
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
    // Where each section's wall meets the floor (x across the room, y toward the back).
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

    // Ceiling halo.
    var ceiling = piece('dc dc-ceil');
    ceiling.appendChild(piece('halo'));
    ceiling.appendChild(piece('halo-inner'));
    world.appendChild(ceiling);

    // A floating cube in each front corner, tucked clear of the screens and panels.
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
      try { window.localStorage.setItem('tp-view', wantRoom ? 'room' : 'simple'); } catch (e) { /* optional */ }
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

  /* If the first seconds in the room run slowly, switch off the decorative motion (flickers,
     cubes, mouse tilt, frosted glass). The room looks the same, just stiller. */
  function watchFrameRate() {
    if (reduceMotion || !window.requestAnimationFrame) { return; }
    var frames = 0;
    var start = 0;
    function tick(now) {
      if (!isRoom() || document.visibilityState !== 'visible') { return; }
      if (!start) { start = now; }
      frames += 1;
      if (now - start < 3000) { window.requestAnimationFrame(tick); return; }
      if (frames / ((now - start) / 1000) < 40) { root.classList.add('lite'); tiltEl.style.transform = ''; }
    }
    window.setTimeout(function () { window.requestAnimationFrame(tick); }, 1500);
  }

  viewToggle.addEventListener('click', function () { setView(!isRoom(), true); });
  labelToggle();

  if (isRoom()) {
    buildRoomDetails();
    watchFrameRate();
    var startZone = window.location.hash.replace('#', '');
    if (ZONE_ORDER.indexOf(startZone) > 0) {
      go(startZone, null, { instant: true });
    } else {
      // Open with a short glide in from the back of the room.
      moveCamera({ x: 0, y: 0, z: 940, yaw: 0 }, true);
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () { go('home'); });
      });
    }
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
