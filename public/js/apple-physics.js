/**
 * EchoTime — Apple Fluid Motion & Physics Engine
 * Implements WWDC "Designing Fluid Interfaces" physics, momentum projection, rubberbanding & spring dynamics.
 */

window.ApplePhysics = (function() {

  // Apple Exponential Decay Momentum Projection (WWDC 2018)
  function projectMomentum(initialVelocity, decelerationRate = 0.998) {
    return (initialVelocity / 1000) * decelerationRate / (1 - decelerationRate);
  }

  // Apple Rubberband Resistance function for boundaries
  function rubberband(overshoot, dimension = 300, constant = 0.55) {
    return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
  }

  // Apple Damped Spring Solver (Damping 1.0 = critically damped default; 0.8 = bouncier momentum)
  function animateSpring(el, properties, options = {}) {
    const damping = options.damping !== undefined ? options.damping : 1.0;
    const response = options.response || 0.35; // speed in seconds
    const initialVelocity = options.velocity || 0;
    const onComplete = options.onComplete || null;

    let startTime = null;

    // Convert response & damping to stiffness and damping coefficient
    const omega = (2 * Math.PI) / response;
    const zeta = damping;

    function step(timestamp) {
      if (!startTime) startTime = timestamp;
      const elapsed = (timestamp - startTime) / 1000;

      let settled = true;

      for (const prop in properties) {
        const target = properties[prop];
        const current = parseFloat(el.dataset[prop] || 0);
        const dist = target - current;

        // Analytical spring equation
        let val;
        if (zeta < 1.0) {
          const omegaD = omega * Math.sqrt(1 - zeta * zeta);
          const env = Math.exp(-zeta * omega * elapsed);
          val = target - env * (dist * Math.cos(omegaD * elapsed) + ((zeta * omega * dist + initialVelocity) / omegaD) * Math.sin(omegaD * elapsed));
        } else {
          const env = Math.exp(-omega * elapsed);
          val = target - env * (dist + (omega * dist + initialVelocity) * elapsed);
        }

        el.dataset[prop] = val;
        
        if (prop === 'scale') {
          el.style.transform = `scale(${val})`;
        } else if (prop === 'y') {
          el.style.transform = `translateY(${val}px)`;
        } else if (prop === 'x') {
          el.style.transform = `translateX(${val}px)`;
        }

        if (Math.abs(target - val) > 0.001) settled = false;
      }

      if (!settled && elapsed < 2.0) {
        requestAnimationFrame(step);
      } else {
        if (onComplete) onComplete();
      }
    }

    requestAnimationFrame(step);
  }

  // 1:1 Pointer Events Direct Manipulation Tracker with Grab Offset & Velocity
  function bindFluidDrag(element, callbacks = {}) {
    let activePointerId = null;
    let startY = 0;
    let currentY = 0;
    let lastY = 0;
    let lastTime = 0;
    let velocityY = 0;

    element.addEventListener('pointerdown', (e) => {
      activePointerId = e.pointerId;
      element.setPointerCapture(e.pointerId);
      startY = e.clientY;
      lastY = e.clientY;
      lastTime = performance.now();
      velocityY = 0;

      if (callbacks.onStart) callbacks.onStart(e);
    });

    element.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePointerId) return;

      const now = performance.now();
      const dt = now - lastTime;
      const dy = e.clientY - lastY;

      if (dt > 0) {
        velocityY = (dy / dt) * 1000; // px/sec
      }

      lastY = e.clientY;
      lastTime = now;
      currentY = e.clientY - startY;

      if (callbacks.onDrag) {
        callbacks.onDrag({ deltaY: currentY, velocityY });
      }
    });

    function handleEnd(e) {
      if (e.pointerId !== activePointerId) return;
      activePointerId = null;
      if (callbacks.onRelease) {
        callbacks.onRelease({ deltaY: currentY, velocityY });
      }
    }

    element.addEventListener('pointerup', handleEnd);
    element.addEventListener('pointercancel', handleEnd);
  }

  // Haptic Feedback Engine
  function triggerHaptic(type = 'light') {
    if ('vibrate' in navigator) {
      if (type === 'light') navigator.vibrate(10);
      else if (type === 'medium') navigator.vibrate(25);
      else if (type === 'heavy') navigator.vibrate([30, 20, 30]);
    }
  }

  return {
    projectMomentum,
    rubberband,
    animateSpring,
    bindFluidDrag,
    triggerHaptic
  };

})();
