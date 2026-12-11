/**
 * Standalone browser initializer for PixelCard (2D Canvas) and NeonLogo (WebGL2)
 * used on the zero-bundle server-rendered All-in-One Socials scan landing page.
 */
export const SOCIALS_EFFECTS_SCRIPT = String.raw`
(() => {
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  // --- 1. PixelCard Canvas Engine ---
  const cardEl = document.getElementById('socials-pixel-card');
  const pxCanvas = document.getElementById('socials-pixel-canvas');
  if (cardEl && pxCanvas) {
    const ctx = pxCanvas.getContext('2d');
    if (ctx) {
      const colors = ['#f8fafc', '#e0f2fe', '#ffc9f4', '#a6f3fa', '#c9a227'];
      const glowColor = [168, 85, 247];
      const gap = 5;
      const pixelSize = 2.2;
      const speed = 35;
      const opacity = 0.55;
      const fade = 0.25;
      const spotlight = 0.5;
      const glow = 0.5;
      const revealDuration = 600;
      const APPEAR = 0.26;

      let width = 0, height = 0, ratio = 1, key = '', count = 0;
      let xs = new Float32Array(0), ys = new Float32Array(0), tints = new Uint8Array(0);
      let sizes = new Float32Array(0), phases = new Float32Array(0), rates = new Float32Array(0);
      let jitters = new Float32Array(0), presence = new Float32Array(0), delays = new Float32Array(0);
      let mask = new Float32Array(0), maskKey = '';
      let time = 0, last = 0, raf = 0, changedAt = 0, maxDistance = 1;
      let originX = 0, originY = 0, pointerX = 0, pointerY = 0;
      let spotX = 0, spotY = 0, spotVX = 0, spotVY = 0, spotPower = 0, hovering = false;
      let pulses = [];

      const smoothstep = (e0, e1, v) => {
        const t = clamp((v - e0) / (e1 - e0), 0, 1);
        return t * t * (3 - 2 * t);
      };
      const easeOutBack = t => {
        const c = 1.9, u = t - 1;
        return 1 + (c + 1) * u * u * u + c * u * u;
      };

      const schedule = () => {
        const span = revealDuration / 1000;
        let far = 1;
        for (let i = 0; i < count; i++) far = Math.max(far, Math.hypot(xs[i] - originX, ys[i] - originY));
        maxDistance = far;
        for (let i = 0; i < count; i++) {
          const dist = Math.hypot(xs[i] - originX, ys[i] - originY) / far;
          delays[i] = dist * span * 0.82 + jitters[i] * span * 0.18;
        }
      };

      const build = () => {
        const rect = cardEl.getBoundingClientRect();
        const w = Math.max(1, Math.round(rect.width));
        const h = Math.max(1, Math.round(rect.height));
        const r = Math.min(window.devicePixelRatio || 1, 2);
        const nextKey = w + 'x' + h + '@' + r;
        if (nextKey === key) return;
        key = nextKey;
        width = w; height = h; ratio = r;
        pxCanvas.width = Math.round(w * r);
        pxCanvas.height = Math.round(h * r);
        const cols = Math.floor((w - 1) / gap) + 1;
        const rows = Math.floor((h - 1) / gap) + 1;
        const ox = (w - (cols - 1) * gap) / 2;
        const oy = (h - (rows - 1) * gap) / 2;
        count = cols * rows;
        const prev = presence;
        xs = new Float32Array(count); ys = new Float32Array(count); tints = new Uint8Array(count);
        sizes = new Float32Array(count); phases = new Float32Array(count); rates = new Float32Array(count);
        jitters = new Float32Array(count); presence = new Float32Array(count); delays = new Float32Array(count);
        let idx = 0;
        for (let c = 0; c < cols; c++) {
          for (let row = 0; row < rows; row++) {
            xs[idx] = ox + c * gap;
            ys[idx] = oy + row * gap;
            tints[idx] = Math.floor(Math.random() * colors.length);
            sizes[idx] = pixelSize * (0.25 + Math.random() * 0.75);
            phases[idx] = Math.random() * Math.PI * 2;
            rates[idx] = 0.55 + Math.random() * 0.9;
            jitters[idx] = Math.random();
            if (prev.length) presence[idx] = prev[Math.min(idx, prev.length - 1)];
            idx++;
          }
        }
        originX = w / 2; originY = h / 2;
        pointerX = originX; pointerY = originY;
        spotX = originX; spotY = originY;
        schedule();
      };

      const frame = now => {
        raf = 0;
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
        last = now;
        time += dt;
        build();

        const want = hovering && !reduce ? 1 : 0;
        spotPower += (want - spotPower) * (1 - Math.exp(-(want ? 6 : 3) * dt));
        const k = 120, damp = 2 * Math.sqrt(k) * 0.9;
        spotVX += (k * (pointerX - spotX) - damp * spotVX) * dt;
        spotVY += (k * (pointerY - spotY) - damp * spotVY) * dt;
        spotX += spotVX * dt; spotY += spotVY * dt;

        const pSpeed = maxDistance / Math.max(0.35, (revealDuration / 1000) * 0.9);
        pulses = pulses.filter(p => {
          p.radius += pSpeed * dt;
          p.power = Math.max(0, 1 - p.radius / (maxDistance + 40));
          return p.power > 0;
        });

        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const mk = count + '|' + width + '|' + height;
        if (maskKey !== mk) {
          maskKey = mk;
          mask = new Float32Array(count);
          const near = Math.min(width, height) * 0.05;
          const far = Math.min(width, height) * 0.42;
          for (let i = 0; i < count; i++) {
            const edge = Math.min(xs[i], width - xs[i], ys[i], height - ys[i]);
            const t = clamp((edge - near) / (far - near), 0, 1);
            mask[i] = 1 - fade * t * t * t * (t * (t * 6 - 15) + 10);
          }
        }

        const elapsed = time - changedAt;
        const appearStep = dt / APPEAR;
        let pSum = 0;
        for (let i = 0; i < count; i++) {
          const cur = presence[i];
          const ready = elapsed >= delays[i] || reduce;
          presence[i] = reduce ? (ready ? 1 : 0) : (ready ? Math.min(1, cur + appearStep) : cur);
          pSum += presence[i];
        }
        const pAvg = count ? pSum / count : 0;

        if (glow > 0 && pAvg > 0.001) {
          const cx = spotPower > 0.01 ? spotX : originX;
          const cy = spotPower > 0.01 ? spotY : originY;
          const reach = Math.max(width, height) * 0.85;
          const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, reach);
          const strength = glow * opacity * 0.32 * Math.min(1, pAvg * 1.4);
          grad.addColorStop(0, 'rgba(' + glowColor[0] + ',' + glowColor[1] + ',' + glowColor[2] + ',' + strength + ')');
          grad.addColorStop(0.45, 'rgba(' + glowColor[0] + ',' + glowColor[1] + ',' + glowColor[2] + ',' + (strength * 0.35) + ')');
          grad.addColorStop(1, 'rgba(' + glowColor[0] + ',' + glowColor[1] + ',' + glowColor[2] + ',0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);
        }

        const spotRadius = Math.min(width, height) * 0.38 + 30;
        const spotStrength = spotlight * spotPower;
        const freq = (speed / 35) * 1.35;

        for (let ci = 0; ci < colors.length; ci++) {
          ctx.fillStyle = colors[ci];
          for (let i = 0; i < count; i++) {
            if (tints[i] !== ci) continue;
            const pr = presence[i];
            if (pr <= 0.002) continue;
            const x = xs[i], y = ys[i];
            let sz = sizes[i];
            let alpha = 0.5 + pr * 0.38;
            if (!reduce) {
              const wave = Math.sin(phases[i] + time * freq * rates[i]);
              sz *= 0.62 + 0.38 * wave;
              alpha += 0.12 * wave + (jitters[i] > 0.92 ? 0.35 * Math.max(0, wave) : 0);
            }
            sz *= easeOutBack(pr);
            const flash = pr < 1 ? Math.sin(pr * Math.PI) : 0;
            sz *= 1 + flash * 0.9;
            alpha += flash * 0.6;
            if (spotStrength > 0.001) {
              const near = smoothstep(spotRadius, 0, Math.hypot(x - spotX, y - spotY));
              sz *= 1 + spotStrength * near * near * 2.4;
              alpha += spotStrength * near * 0.45;
            }
            alpha = Math.min(1, alpha) * mask[i] * opacity;
            if (alpha <= 0.004) continue;
            for (let p = 0; p < pulses.length; p++) {
              const pulse = pulses[p];
              const band = (Math.hypot(x - pulse.x, y - pulse.y) - pulse.radius) / 26;
              const wave = Math.exp(-band * band) * pulse.power;
              sz *= 1 + wave * 1.4;
              alpha = Math.min(1, alpha + wave * 0.5);
            }
            if (sz <= 0.05) continue;
            ctx.globalAlpha = alpha;
            ctx.fillRect(x - sz * 0.5, y - sz * 0.5, sz, sz);
          }
        }
        ctx.globalAlpha = 1;
        if (!document.hidden) raf = requestAnimationFrame(frame);
      };

      const local = e => {
        const rect = cardEl.getBoundingClientRect();
        return [e.clientX - rect.left, e.clientY - rect.top];
      };
      cardEl.addEventListener('pointerenter', e => {
        const [x, y] = local(e);
        hovering = e.pointerType !== 'touch';
        pointerX = x; pointerY = y;
        if (spotPower < 0.01) { spotX = x; spotY = y; spotVX = 0; spotVY = 0; }
      });
      cardEl.addEventListener('pointermove', e => {
        const [x, y] = local(e);
        pointerX = x; pointerY = y;
      });
      cardEl.addEventListener('pointerleave', () => { hovering = false; });
      cardEl.addEventListener('pointerdown', e => {
        if (reduce) return;
        const [x, y] = local(e);
        pulses.push({ x, y, radius: 0, power: 1 });
      });
      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(() => build()).observe(cardEl);
      }
      build();
      raf = requestAnimationFrame(frame);
    }
  }

  // --- 2. NeonLogo WebGL2 Engine for "TAPIFYYY" ---
  const neonBox = document.getElementById('tapifyyy-neon');
  const neonCanvas = document.getElementById('tapifyyy-neon-canvas');
  if (neonBox && neonCanvas) {
    const gl = neonCanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (gl) {
      const VERTEX = '#version 300 es\nvoid main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.0-1.0,0.0,1.0);}';
      const FRAGMENT = '#version 300 es\nprecision highp float;uniform sampler2D uField;uniform sampler2D uPalette;uniform vec2 uRes;uniform vec3 uBase;uniform float uGain;uniform float uGrow;uniform vec3 uHand;uniform vec3 uRadii;uniform float uCool;uniform float uSwell;uniform float uLit;uniform vec4 uFlare;uniform float uFlareWidth;uniform float uOpacity;out vec4 outColor;void main(){vec2 frag=gl_FragCoord.xy;float f=min(texture(uField,frag/uRes).r*uGain,1.0)*uGrow;vec2 dv=frag-uHand.xy;float d2=dot(dv,dv);float on=uHand.z;float m=uLit;if(on>0.002){f=min(f*(1.0+uSwell*on*exp(-d2/(uRadii.z*uRadii.z))),1.0);float r=sqrt(d2)/uRadii.x;float k=r<0.45?mix(1.0,0.6,r/0.45):mix(0.6,0.0,clamp((r-0.45)/0.55,0.0,1.0));f*=1.0-uCool*on*k;float t=clamp(1.0-d2/(uRadii.y*uRadii.y),0.0,1.0);m=max(m,on*t*t*(3.0-2.0*t));}if(uFlare.z>0.0){float fd=length(frag-uFlare.xy);float lead=clamp((uFlare.z-fd)/uFlareWidth+0.5,0.0,1.0);float trail=clamp((uFlare.w-fd)/uFlareWidth+0.5,0.0,1.0);lead=lead*lead*(3.0-2.0*lead);trail=trail*trail*(3.0-2.0*trail);m=max(m,lead*(1.0-trail));}vec4 heat=texture(uPalette,vec2((f*255.0+0.5)/256.0,0.5));float grey=clamp((f*255.0-70.0)/45.0,0.0,1.0);vec3 rgb=mix(uBase,heat.rgb,m);float alpha=mix(grey,heat.a,m)*uOpacity;outColor=vec4(rgb*alpha,alpha);}';
      const compile = (type, src) => {
        const s = gl.createShader(type);
        if (!s) return null;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      };
      const vs = compile(gl.VERTEX_SHADER, VERTEX);
      const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
      const prog = vs && fs ? gl.createProgram() : null;
      if (vs && fs && prog) {
        gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
        gl.deleteShader(vs); gl.deleteShader(fs);
        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          const fb = neonBox.querySelector('.neon-fallback');
          if (fb) fb.className = 'neon-sr-only';
          const u = {};
          ['uField','uPalette','uRes','uBase','uGain','uGrow','uHand','uRadii','uCool','uSwell','uLit','uFlare','uFlareWidth','uOpacity'].forEach(n => u[n] = gl.getUniformLocation(prog, n));
          const vao = gl.createVertexArray();
          const makeTex = () => {
            const t = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, t);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            return t;
          };
          const fieldTex = makeTex(), palTex = makeTex();
          const stops = [[255,201,244],[234,111,224],[211,81,182],[166,243,250],[111,214,247],[90,174,240],[43,75,184],[18,22,70]];
          const pal = new Uint8Array(256 * 4);
          for (let i = 34; i < 256; i++) {
            const x = ((i - 34) / 221) * (stops.length - 1);
            const k = Math.min(stops.length - 2, Math.floor(x));
            const f = x - k;
            for (let c = 0; c < 3; c++) pal[i * 4 + c] = Math.round(stops[k][c] + (stops[k + 1][c] - stops[k][c]) * f);
            pal[i * 4 + 3] = Math.round(255 * clamp((i - 34) / 26, 0, 1));
          }
          gl.bindTexture(gl.TEXTURE_2D, palTex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pal);

          const fieldCanvas = document.createElement('canvas');
          let cw = 1, ch = 1, ratio = 1, unit = 1, gain = 1, box = [0,0,0,0], fieldKey = '';
          let grow = reduce ? 1 : 0, growing = !reduce, drift = 0, last = 0, flare = null;
          let hand = { x: 0, y: 0, tx: 0, ty: 0, power: 0, placed: false };
          let pointer = { x: 0, y: 0, inside: false };

          const rebuildField = () => {
            const k = neonCanvas.width + 'x' + neonCanvas.height;
            if (k === fieldKey) return;
            fieldKey = k;
            fieldCanvas.width = neonCanvas.width;
            fieldCanvas.height = neonCanvas.height;
            const ctx = fieldCanvas.getContext('2d');
            if (!ctx) return;
            ctx.fillStyle = '#000';
            ctx.fillRect(0, 0, fieldCanvas.width, fieldCanvas.height);
            const bw = fieldCanvas.width * 0.86, bh = fieldCanvas.height * 0.82;
            const cx = fieldCanvas.width / 2, cy = fieldCanvas.height / 2;
            ctx.font = '800 100px Inter, system-ui, sans-serif';
            const m = ctx.measureText('TAPIFYYY');
            const left = m.actualBoundingBoxLeft || 0, right = m.actualBoundingBoxRight || m.width;
            const ascent = m.actualBoundingBoxAscent || 72, descent = m.actualBoundingBoxDescent || 0;
            const mw = left + right, mh = ascent + descent;
            const scale = Math.min(bw / Math.max(mw, 1), bh / Math.max(mh, 1));
            const dw = mw * scale, dh = mh * scale;
            const x = cx - dw / 2 + left * scale, y = cy + ((ascent - descent) / 2) * scale;
            box = [cx, cy, dw, dh];
            unit = Math.sqrt(Math.max(dw * dh, 1)) / 139;
            const offset = fieldCanvas.width * 3 + 64;
            ctx.font = '800 ' + (100 * scale) + 'px Inter, system-ui, sans-serif';
            ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
            ctx.shadowColor = '#fff';
            ctx.shadowBlur = 10 * unit;
            ctx.shadowOffsetX = offset; ctx.shadowOffsetY = 0;
            ctx.fillStyle = '#fff';
            ctx.fillText('TAPIFYYY', x - offset, y);
            ctx.fillText('TAPIFYYY', x - offset, y);
            ctx.shadowColor = 'transparent';
            gain = 2.0;
            gl.bindTexture(gl.TEXTURE_2D, fieldTex);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, fieldCanvas);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          };

          const resizeNeon = () => {
            const w = Math.max(1, neonBox.clientWidth), h = Math.max(1, neonBox.clientHeight);
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            cw = w; ch = h; ratio = dpr;
            neonCanvas.width = Math.max(1, Math.round(w * dpr));
            neonCanvas.height = Math.max(1, Math.round(h * dpr));
          };

          const renderNeon = now => {
            const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
            last = now;
            resizeNeon();
            rebuildField();
            if (growing) { grow = Math.min(1, grow + dt / 0.9); if (grow >= 1) growing = false; }
            let want = 0;
            if (pointer.inside) { hand.tx = pointer.x; hand.ty = pointer.y; want = 1; }
            else if (!reduce) {
              drift += dt * 2;
              const r = ratio || 1;
              hand.tx = (box[0] + Math.sin(drift * 0.53) * box[2] * 0.42) / r;
              hand.ty = (box[1] + Math.sin(drift * 0.79 + 0.6) * box[3] * 0.32) / r;
              want = grow;
            }
            if (!hand.placed && want) { hand.x = hand.tx; hand.y = hand.ty; hand.placed = true; }
            const follow = 1 - Math.pow(0.002, dt);
            hand.x += (hand.tx - hand.x) * follow;
            hand.y += (hand.ty - hand.y) * follow;
            hand.power += (want - hand.power) * (1 - Math.pow(0.01, dt));
            if (flare) { flare.age += dt; if (flare.age >= 2.2) flare = null; }

            gl.viewport(0, 0, neonCanvas.width, neonCanvas.height);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.useProgram(prog);
            gl.bindVertexArray(vao);
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fieldTex);
            gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, palTex);
            gl.uniform1i(u.uField, 0); gl.uniform1i(u.uPalette, 1);
            gl.uniform2f(u.uRes, neonCanvas.width, neonCanvas.height);
            gl.uniform3f(u.uBase, 0.659, 0.333, 0.969);
            gl.uniform1f(u.uGain, gain);
            gl.uniform1f(u.uGrow, grow * grow * (3 - 2 * grow));
            gl.uniform3f(u.uHand, hand.x * ratio, neonCanvas.height - hand.y * ratio, hand.power);
            gl.uniform3f(u.uRadii, 85 * unit * 1.5, 122.5 * unit * 1.5, 62 * unit * 1.5);
            gl.uniform1f(u.uCool, 0.625);
            gl.uniform1f(u.uSwell, 0.075);
            gl.uniform1f(u.uLit, 0);
            gl.uniform4f(u.uFlare, 0, 0, 0, 0);
            gl.uniform1f(u.uFlareWidth, 70 * unit);
            gl.uniform1f(u.uOpacity, 1);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            if (!document.hidden) requestAnimationFrame(renderNeon);
          };

          neonBox.addEventListener('pointermove', e => {
            const rect = neonBox.getBoundingClientRect();
            pointer.x = e.clientX - rect.left; pointer.y = e.clientY - rect.top; pointer.inside = true;
          });
          neonBox.addEventListener('pointerleave', () => { pointer.inside = false; });
          requestAnimationFrame(renderNeon);
        }
      }
    }
  }
})();
`;
