// Recipient View & Interactive Predictions Script
document.addEventListener('DOMContentLoaded', async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const capsuleId = urlParams.get('id');

  if (!capsuleId) {
    document.getElementById('loadingState').innerHTML = `<h2>Invalid Capsule Link</h2>`;
    return;
  }

  let audioCtx = null;
  let isSoundscapePlaying = false;

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Subscribe to Real-Time SSE Live Reload Events
  if (window.EventSource) {
    const eventSource = new EventSource(`/api/capsules/${capsuleId}/events`);
    eventSource.addEventListener('reload', () => {
      console.log('⚡ Live update received from server! Refreshing capsule data...');
      fetchCapsuleData();
    });
  }

  fetchCapsuleData();

  async function fetchCapsuleData(enteredPasscode = '') {
    try {
      let endpoint = `/api/capsules/${capsuleId}`;
      if (enteredPasscode) endpoint += `?passcode=${encodeURIComponent(enteredPasscode)}`;

      const response = await fetch(endpoint);
      const data = await response.json();

      if (!data.success) {
        document.getElementById('loadingState').innerHTML = `<h2>Capsule Not Found</h2>`;
        return;
      }

      document.getElementById('loadingState').style.display = 'none';

      if (data.isPasscodeRequired) {
        document.getElementById('passcodeSection').style.display = 'block';
        document.getElementById('btnUnlockPasscode').onclick = () => {
          const val = document.getElementById('passcodeInput').value;
          if (val) fetchCapsuleData(val);
        };
        return;
      }

      document.getElementById('passcodeSection').style.display = 'none';
      const capsule = data.capsule;

      if (!capsule.isUnlocked) {
        renderLockedTimelineState(capsule);
      } else {
        renderUnlockedState(capsule, enteredPasscode);
      }

    } catch (err) {
      console.error(err);
      document.getElementById('loadingState').innerHTML = `<h2>Failed to load capsule.</h2>`;
    }
  }

  function renderLockedTimelineState(capsule) {
    document.getElementById('lockedState').style.display = 'block';
    document.getElementById('lockedTitle').textContent = capsule.title || 'Untitled Time Capsule';
    document.getElementById('lockedSender').textContent = capsule.senderName || 'Anonymous';
    
    if (capsule.location) {
      document.getElementById('lockedLocation').textContent = `📍 Sealed in ${capsule.location}`;
    }

    const timelineContainer = document.getElementById('timelineContainer');
    timelineContainer.innerHTML = '';

    const teasers = capsule.teasers || [];

    if (teasers.length === 0) {
      timelineContainer.innerHTML = `<p style="color: var(--label-secondary);">No teaser milestones set. Waiting for final unlock date.</p>`;
    } else {
      teasers.forEach((teaser, tIdx) => {
        const eventCard = document.createElement('div');
        eventCard.className = 'timeline-event-card';

        let mediaHtml = '';
        if (teaser.isUnlocked && teaser.mediaUrl) {
          mediaHtml = `<div style="margin-top: 14px; border-radius: 12px; overflow: hidden; border: 1px solid var(--border-rim-light);"><img src="${teaser.mediaUrl}" style="width: 100%; max-height: 250px; object-fit: cover;"></div>`;
        }

        eventCard.innerHTML = `
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <span style="font-family: var(--font-mono); font-size: 0.8rem; font-weight: 700; color: var(--accent-primary);">
              ${teaser.isUnlocked ? '🔓 UNLOCKED TEASER' : '🔒 PENDING TEASER'}
            </span>
            <span style="font-size: 0.8rem; color: var(--label-tertiary);">${new Date(teaser.unlockDate).toLocaleDateString()}</span>
          </div>

          <h4 style="font-size: 1.15rem; font-weight: 700; margin-bottom: 6px; color: var(--label-primary);">${escapeHtml(teaser.title)}</h4>
          
          ${teaser.isUnlocked ? `
            <p style="color: #f1f5f9; font-style: italic; font-size: 1rem;">"${escapeHtml(teaser.hint) || 'Teaser revealed!'}"</p>
            ${mediaHtml}
          ` : `
            <p style="color: var(--label-secondary); font-size: 0.9rem;">
              Unlocks on ${new Date(teaser.unlockDate).toLocaleString()}
              <span id="teaserCountdown_${tIdx}" style="display: inline-block; margin-left: 6px; font-weight: 600; color: var(--accent-primary); font-family: var(--font-mono);"></span>
            </p>
          `}
        `;

        timelineContainer.appendChild(eventCard);
      });
    }

    // Render Locked Future Predictions Section so recipients can submit guesses!
    if (capsule.predictions && capsule.predictions.length > 0) {
      const predCard = document.createElement('div');
      predCard.style.cssText = 'background: rgba(0,0,0,0.4); border: 1px solid var(--border-rim-light); border-radius: var(--radius-lg); padding: 24px; margin-top: 30px;';
      
      let predHtml = `<h3 style="font-size: 1.3rem; font-weight: 700; color: var(--accent-primary); margin-bottom: 16px;">🔮 Future Predictions & Polls (Guess Before Unlock!)</h3>`;
      
      capsule.predictions.forEach((p, idx) => {
        predHtml += `
          <div style="background: var(--material-thick); border: 1px solid var(--border-rim-subtle); border-radius: 12px; padding: 16px; margin-bottom: 12px;">
            <div style="font-weight: 700; font-size: 1rem; color: var(--label-primary); margin-bottom: 8px;">Q${idx+1}: ${escapeHtml(p.question)}</div>
            <div style="display: flex; gap: 8px;">
              <input type="text" id="guessInput_${idx}" class="form-control" placeholder="Type your guess here..." style="min-height: 40px; font-size: 0.9rem;">
              <button type="button" class="btn btn-primary" style="min-height: 40px; padding: 0 16px; font-size: 0.85rem;" onclick="submitGuess(${idx})">Submit</button>
            </div>
            <div id="guessMsg_${idx}" style="font-size: 0.8rem; color: #34d399; margin-top: 6px; display: none;"></div>
          </div>
        `;
      });

      predCard.innerHTML = predHtml;
      timelineContainer.appendChild(predCard);
    }

    const targetDate = new Date(capsule.unlockDate).getTime();
    function updateCountdown() {
      const now = new Date().getTime();
      const distance = targetDate - now;

      if (distance <= 0) {
        clearInterval(timerInterval);
        location.reload();
        return;
      }

      // Client-side Teaser Timer Check: If any teaser unlock date is reached, reload site/capsule
      for (let i = 0; i < teasers.length; i++) {
        const teaser = teasers[i];
        if (!teaser.isUnlocked && teaser.unlockDate) {
          const teaserTarget = new Date(teaser.unlockDate).getTime();
          const teaserDist = teaserTarget - now;

          if (teaserDist <= 0) {
            console.log(`⏰ Client-side teaser timer reached for "${teaser.title}"! Reloading site...`);
            clearInterval(timerInterval);
            location.reload();
            return;
          } else {
            const cdSpan = document.getElementById(`teaserCountdown_${i}`);
            if (cdSpan) {
              const tHours = Math.floor(teaserDist / (1000 * 60 * 60));
              const tMins = Math.floor((teaserDist % (1000 * 60 * 60)) / (1000 * 60));
              const tSecs = Math.floor((teaserDist % (1000 * 60)) / 1000);
              cdSpan.textContent = `(⏳ in ${tHours > 0 ? tHours + 'h ' : ''}${String(tMins).padStart(2, '0')}m ${String(tSecs).padStart(2, '0')}s)`;
            }
          }
        }
      }

      const days = Math.floor(distance / (1000 * 60 * 60 * 24));
      const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);

      document.getElementById('cdDays').textContent = String(days).padStart(2, '0');
      document.getElementById('cdHours').textContent = String(hours).padStart(2, '0');
      document.getElementById('cdMins').textContent = String(minutes).padStart(2, '0');
      document.getElementById('cdSecs').textContent = String(seconds).padStart(2, '0');
    }

    updateCountdown();
    const timerInterval = setInterval(updateCountdown, 1000);

    const currentUrl = encodeURIComponent(window.location.href);
    document.getElementById('btnShareWA').href = `https://api.whatsapp.com/send?text=${encodeURIComponent(`I sent you a Time Capsule! Check the timeline clues here: `)}${currentUrl}`;
  }

  // Submit Guess Endpoint Call
  window.submitGuess = async function(qIndex) {
    const input = document.getElementById(`guessInput_${qIndex}`);
    const msg = document.getElementById(`guessMsg_${qIndex}`);
    if (!input || !input.value.trim()) return;

    try {
      const res = await fetch(`/api/capsules/${capsuleId}/guess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionIndex: qIndex,
          recipientName: 'Friend',
          guessText: input.value.trim()
        })
      });
      const result = await res.json();
      if (result.success) {
        msg.textContent = '✓ Your guess was sealed! It will reveal when the capsule unlocks.';
        msg.style.display = 'block';
        input.value = '';
      }
    } catch (err) {
      console.error(err);
    }
  };

  function renderUnlockedState(capsule, passcode = '') {
    document.getElementById('unlockedState').style.display = 'block';
    document.getElementById('unlockedTitle').textContent = capsule.title || 'Memory Vault';
    document.getElementById('unlockedSender').textContent = capsule.senderName || 'Sender';

    if (capsule.location) {
      document.getElementById('unlockedLocation').textContent = `📍 Preserved in ${capsule.location}`;
    }

    if (capsule.soundscape && capsule.soundscape !== 'none') {
      const soundBtn = document.getElementById('btnSoundscape');
      soundBtn.style.display = 'inline-flex';
      soundBtn.addEventListener('click', () => toggleSoundscape(capsule.soundscape));
    }

    const waxSeal = document.getElementById('interactiveWaxSeal');
    const sealWrapper = document.getElementById('waxSealWrapper');

    if (waxSeal && window.ApplePhysics) {
      let isUnsealed = false;

      ApplePhysics.bindFluidDrag(waxSeal, {
        onStart: () => {
          ApplePhysics.triggerHaptic('light');
        },
        onDrag: ({ deltaY }) => {
          if (isUnsealed) return;
          const rbY = ApplePhysics.rubberband(deltaY, 200, 0.55);
          waxSeal.style.transform = `translateY(${rbY}px) scale(0.96)`;
        },
        onRelease: ({ velocityY }) => {
          if (isUnsealed) return;
          if (Math.abs(velocityY) > 400 || parseFloat(waxSeal.dataset.y || 0) > 60) {
            triggerUnsealAnimation();
          } else {
            waxSeal.style.transform = `translateY(0px) scale(1)`;
          }
        }
      });

      waxSeal.addEventListener('click', () => {
        if (!isUnsealed) triggerUnsealAnimation();
      });

      function triggerUnsealAnimation() {
        isUnsealed = true;
        ApplePhysics.triggerHaptic('heavy');
        waxSeal.classList.add('breaking');

        if (typeof confetti === 'function') {
          confetti({ particleCount: 150, spread: 80, origin: { y: 0.5 } });
        }

        setTimeout(() => {
          sealWrapper.style.display = 'none';
        }, 800);
      }
    }

    // Letter
    if (capsule.letter) {
      document.getElementById('letterSection').style.display = 'block';
      document.getElementById('letterBody').textContent = capsule.letter;
    }

    // Predictions & Submitted Guesses Reveal
    if (capsule.predictions && capsule.predictions.length > 0) {
      document.getElementById('predictionsSection').style.display = 'block';
      const pGrid = document.getElementById('predictionsGrid');
      pGrid.innerHTML = '';

      const guesses = capsule.guesses || [];

      capsule.predictions.forEach((p, i) => {
        const item = document.createElement('div');
        item.style.cssText = 'background: var(--material-thick); border: 1px solid var(--border-rim-subtle); border-radius: var(--radius-md); padding: 20px;';
        
        let guessesHtml = '';
        const matchingGuesses = guesses.filter(g => g.questionIndex === i);
        if (matchingGuesses.length > 0) {
          guessesHtml = `<div style="margin-top: 10px; font-size: 0.85rem; color: var(--label-secondary);">Submitted Recipient Guesses: ${matchingGuesses.map(g => `<em>"${g.guessText}"</em>`).join(', ')}</div>`;
        }

        item.innerHTML = `
          <div style="font-weight: 700; font-size: 1.1rem; color: var(--accent-primary); margin-bottom: 8px;">🔮 Prediction #${i+1}: ${p.question}</div>
          <div style="font-size: 1.05rem; color: #fff; background: rgba(0,0,0,0.3); padding: 12px 16px; border-radius: 8px; border-left: 3px solid var(--accent-primary);">
            Sealed Answer: <strong>${p.answer}</strong>
          </div>
          ${guessesHtml}
        `;
        pGrid.appendChild(item);
      });
    }

    if (capsule.spotifyUrl) {
      const embedUrl = convertToSpotifyEmbed(capsule.spotifyUrl);
      if (embedUrl) {
        document.getElementById('spotifySection').style.display = 'block';
        document.getElementById('spotifyIframe').src = embedUrl;
      }
    }

    if (capsule.youtubeUrl) {
      const embedUrl = convertToYouTubeEmbed(capsule.youtubeUrl);
      if (embedUrl) {
        document.getElementById('youtubeSection').style.display = 'block';
        document.getElementById('youtubeIframe').src = embedUrl;
      }
    }

    if (capsule.media && capsule.media.length > 0) {
      document.getElementById('mediaSection').style.display = 'block';
      const grid = document.getElementById('galleryGrid');
      grid.innerHTML = '';

      capsule.media.forEach(m => {
        const card = document.createElement('div');
        card.style.cssText = 'background: #000; border-radius: var(--radius-md); overflow: hidden; border: 1px solid var(--border-rim-subtle); aspect-ratio: 4/3;';

        if (m.type === 'photo') {
          card.innerHTML = `<img src="${m.url}" style="width:100%; height:100%; object-fit:cover; cursor:pointer;" onclick="window.open('${m.url}', '_blank')">`;
        } else if (m.type === 'video') {
          card.innerHTML = `<video src="${m.url}" controls style="width:100%; height:100%; object-fit:cover;"></video>`;
        } else if (m.type === 'audio') {
          card.innerHTML = `
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100%; padding:15px; background:rgba(20,25,45,0.9);">
              <span style="font-size:2rem; margin-bottom:8px;">🎵 Audio Note</span>
              <audio src="${m.url}" controls style="width:100%;"></audio>
            </div>
          `;
        }
        grid.appendChild(card);
      });
    }

    let zipUrl = `/api/capsules/${capsule.id}/export`;
    if (passcode) zipUrl += `?passcode=${encodeURIComponent(passcode)}`;
    document.getElementById('btnDownloadZip').href = zipUrl;

    // Seal Status & Action Logic
    const sealBtn = document.getElementById('btnSealCapsule');
    const sealBanner = document.getElementById('sealStatusBanner');
    const sealTimeSpan = document.getElementById('sealDeleteTime');

    if (capsule.sealedAt && capsule.scheduledDeleteAt) {
      if (sealBanner && sealTimeSpan) {
        sealBanner.style.display = 'block';
        sealTimeSpan.textContent = new Date(capsule.scheduledDeleteAt).toLocaleString();
      }
      if (sealBtn) {
        sealBtn.disabled = true;
        sealBtn.textContent = '🔒 Capsule Sealed (Auto-Delete Scheduled)';
        sealBtn.style.opacity = '0.7';
      }
    } else if (sealBtn) {
      sealBtn.onclick = async () => {
        if (!confirm('Are you sure you want to seal this capsule? The memory vault will be permanently deleted 2 days (48 hours) after sealing.')) {
          return;
        }

        try {
          sealBtn.disabled = true;
          sealBtn.textContent = 'Sealing...';
          const res = await fetch(`/api/capsules/${capsule.id}/seal`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
          });
          const result = await res.json();
          if (result.success) {
            alert(result.message);
            if (sealBanner && sealTimeSpan) {
              sealBanner.style.display = 'block';
              sealTimeSpan.textContent = new Date(result.scheduledDeleteAt).toLocaleString();
            }
            sealBtn.textContent = '🔒 Capsule Sealed (Auto-Delete Scheduled)';
            sealBtn.style.opacity = '0.7';
          } else {
            alert('Failed to seal capsule: ' + (result.error || 'Unknown error'));
            sealBtn.disabled = false;
            sealBtn.textContent = '🔒 Seal Capsule (Delete in 2 Days)';
          }
        } catch (err) {
          console.error(err);
          alert('Error sealing capsule.');
          sealBtn.disabled = false;
          sealBtn.textContent = '🔒 Seal Capsule (Delete in 2 Days)';
        }
      };
    }
  }

  function toggleSoundscape(type) {
    const btn = document.getElementById('btnSoundscape');
    if (isSoundscapePlaying && audioCtx) {
      audioCtx.close();
      audioCtx = null;
      isSoundscapePlaying = false;
      btn.textContent = '🔊 Play Ambient Soundscape';
      return;
    }

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContext();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    if (type === 'starlight') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(432, audioCtx.currentTime);
    } else if (type === 'lofi_rain') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, audioCtx.currentTime);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, audioCtx.currentTime);
    }

    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();

    isSoundscapePlaying = true;
    btn.textContent = '⏸️ Stop Ambient Soundscape';
  }

  function convertToSpotifyEmbed(url) {
    const match = url.match(/spotify\.com\/(track|playlist|album)\/([a-zA-Z0-9]+)/);
    return match ? `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator&theme=0` : null;
  }

  function convertToYouTubeEmbed(url) {
    const match = url.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/);
    return (match && match[2].length === 11) ? `https://www.youtube.com/embed/${match[2]}` : null;
  }
});

function copyCurrentLink() {
  navigator.clipboard.writeText(window.location.href);
  alert('Capsule link copied to clipboard!');
}
