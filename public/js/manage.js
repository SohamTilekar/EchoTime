// Creator Control Hub Script
document.addEventListener('DOMContentLoaded', async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const id = urlParams.get('id');
  const token = urlParams.get('token');

  if (!id || !token) {
    document.getElementById('loadingState').innerHTML = `<h2>Unauthorized Access</h2>`;
    return;
  }

  let capsuleData = null;
  let editableTeasers = [];
  const deletedMediaIds = [];

  fetchManagementData();

  async function fetchManagementData() {
    try {
      const response = await fetch(`/api/capsules/${id}/manage?token=${token}`);
      const data = await response.json();

      if (!data.success) {
        document.getElementById('loadingState').innerHTML = `<h2>Access Denied</h2>`;
        return;
      }

      document.getElementById('loadingState').style.display = 'none';
      document.getElementById('manageCard').style.display = 'block';

      capsuleData = data.capsule;
      populateForm(capsuleData, data.recipientLink);
      fetchNotificationLogs();

    } catch (err) {
      console.error(err);
      document.getElementById('loadingState').innerHTML = `<h2>Failed to load capsule data.</h2>`;
    }
  }

  function populateForm(c, recipientLink) {
    document.getElementById('mgrTitle').textContent = c.title || 'Untitled Time Capsule';
    document.getElementById('mgrCreated').textContent = new Date(c.createdDate).toLocaleDateString();
    document.getElementById('mgrRecipientsCount').textContent = `${(c.recipients || []).length} Recipient(s)`;

    const now = new Date();
    const isUnlocked = now >= new Date(c.unlockDate) || c.forceUnlocked;
    const badge = document.getElementById('statusBadge');
    if (isUnlocked) {
      badge.textContent = 'UNLOCKED';
      badge.style.background = 'rgba(16,185,129,0.2)';
      badge.style.color = '#34d399';
    } else {
      badge.textContent = 'LOCKED';
    }

    document.getElementById('mgrRecipientLink').value = recipientLink;
    document.getElementById('btnOpenPublic').href = recipientLink;

    document.getElementById('editTitle').value = c.title || '';
    document.getElementById('editLetter').value = c.letter || '';
    document.getElementById('editSpotifyUrl').value = c.spotifyUrl || '';
    document.getElementById('editYoutubeUrl').value = c.youtubeUrl || '';

    if (c.unlockDate) {
      const dt = new Date(c.unlockDate);
      dt.setMinutes(dt.getMinutes() - dt.getTimezoneOffset());
      document.getElementById('editUnlockDate').value = dt.toISOString().slice(0, 16);
    }

    editableTeasers = (c.teasers || []).map(t => ({ ...t }));
    renderEditableTeasers();

    renderExistingMedia(c.media || []);
  }

  function renderEditableTeasers() {
    const container = document.getElementById('editTeasersList');
    if (!container) return;

    container.innerHTML = '';

    if (editableTeasers.length === 0) {
      container.innerHTML = `<p style="color: var(--text-muted); font-size: 0.85rem;">No teaser milestones configured.</p>`;
      return;
    }

    editableTeasers.forEach((t, idx) => {
      const card = document.createElement('div');
      card.style.cssText = 'background: rgba(0, 0, 0, 0.4); border: 1px solid var(--border-rim-light); border-radius: 12px; padding: 16px; position: relative;';

      let localDateStr = '';
      if (t.unlockDate) {
        const dt = new Date(t.unlockDate);
        dt.setMinutes(dt.getMinutes() - dt.getTimezoneOffset());
        localDateStr = dt.toISOString().slice(0, 16);
      }

      card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <strong style="color: var(--accent-primary); font-size: 0.95rem;">📍 Milestone #${idx + 1}</strong>
          <button type="button" class="btn btn-secondary" style="padding: 4px 10px; font-size: 0.75rem; color: #fca5a5; border-color: rgba(239,68,68,0.4);" onclick="removeTeaser(${idx})">✕ Remove</button>
        </div>

        <div class="form-row" style="margin-bottom: 10px;">
          <div class="form-group" style="margin-bottom: 0;">
            <label class="form-label" style="font-size: 0.8rem;">Teaser Title</label>
            <input type="text" id="tTitle_${idx}" class="form-control" value="${t.title || ''}" placeholder="e.g. Memory Clue #1">
          </div>
          <div class="form-group" style="margin-bottom: 0;">
            <label class="form-label" style="font-size: 0.8rem;">Unlock Date & Time</label>
            <input type="datetime-local" id="tUnlockDate_${idx}" class="form-control" value="${localDateStr}">
          </div>
        </div>

        <div class="form-group" style="margin-bottom: 0;">
          <label class="form-label" style="font-size: 0.8rem;">Teaser Clue / Hint Text</label>
          <input type="text" id="tHint_${idx}" class="form-control" value="${t.hint || ''}" placeholder="e.g. Something warm from our summer trip...">
        </div>
      `;
      container.appendChild(card);
    });
  }

  document.getElementById('btnAddTeaser')?.addEventListener('click', () => {
    editableTeasers.push({
      id: 't_new_' + Date.now(),
      title: `Teaser #${editableTeasers.length + 1}`,
      unlockDate: new Date(Date.now() + 86400000).toISOString(),
      type: 'text',
      hint: ''
    });
    renderEditableTeasers();
  });

  window.removeTeaser = function(index) {
    editableTeasers.splice(index, 1);
    renderEditableTeasers();
  };

  function renderExistingMedia(mediaList) {
    const grid = document.getElementById('existingMediaGrid');
    grid.innerHTML = '';

    if (mediaList.length === 0) {
      grid.innerHTML = `<p style="color: var(--text-muted); font-size: 0.85rem;">No media files uploaded yet.</p>`;
      return;
    }

    mediaList.forEach(m => {
      if (deletedMediaIds.includes(m.id)) return;

      const item = document.createElement('div');
      item.className = 'file-preview-item';
      item.innerHTML = `
        <div class="file-preview-thumb" style="display:flex; align-items:center; justify-content:center; background:rgba(0,0,0,0.5);">
          ${m.type === 'photo' ? `<img src="${m.url}" style="width:100%; height:100%; object-fit:cover;">` : (m.type === 'video' ? '🎥' : '🎵')}
        </div>
        <div style="font-size:0.75rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:4px;">${m.originalName || m.filename}</div>
        <button type="button" class="remove-file-btn" onclick="markDeleteMedia('${m.id}')">✕</button>
      `;
      grid.appendChild(item);
    });
  }

  window.markDeleteMedia = function(mediaId) {
    if (confirm('Remove this media file from capsule?')) {
      deletedMediaIds.push(mediaId);
      renderExistingMedia(capsuleData.media || []);
    }
  };

  const editForm = document.getElementById('editForm');
  editForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Read updated teaser input values from DOM
    editableTeasers.forEach((t, idx) => {
      const titleInput = document.getElementById(`tTitle_${idx}`);
      const dateInput = document.getElementById(`tUnlockDate_${idx}`);
      const hintInput = document.getElementById(`tHint_${idx}`);

      if (titleInput) t.title = titleInput.value.trim() || `Teaser #${idx + 1}`;
      if (dateInput && dateInput.value) t.unlockDate = new Date(dateInput.value).toISOString();
      if (hintInput) t.hint = hintInput.value.trim();
    });

    const formData = new FormData();
    formData.append('title', document.getElementById('editTitle').value);
    formData.append('unlockDate', document.getElementById('editUnlockDate').value);
    formData.append('letter', document.getElementById('editLetter').value);
    formData.append('spotifyUrl', document.getElementById('editSpotifyUrl').value);
    formData.append('youtubeUrl', document.getElementById('editYoutubeUrl').value);
    formData.append('teasersJson', JSON.stringify(editableTeasers));
    formData.append('deletedMediaIds', JSON.stringify(deletedMediaIds));

    const newFiles = document.getElementById('editNewFiles').files;
    Array.from(newFiles).forEach(f => formData.append('newFiles', f));

    try {
      const res = await fetch(`/api/capsules/${id}/manage?token=${token}`, {
        method: 'PUT',
        body: formData
      });
      const result = await res.json();
      if (result.success) {
        alert('Capsule & Timeline updated successfully!');
        location.reload();
      } else {
        alert('Error: ' + result.error);
      }
    } catch (err) {
      console.error(err);
      alert('Failed to update capsule.');
    }
  });

  document.getElementById('btnForceUnlock').addEventListener('click', async () => {
    if (confirm('⚡ Force Unlock capsule immediately? All recipients will be able to unseal the grand memory vault now.')) {
      try {
        const res = await fetch(`/api/capsules/${id}/force-unlock?token=${token}`, { method: 'POST' });
        const result = await res.json();
        if (result.success) {
          alert('Capsule Force Unlocked!');
          location.reload();
        } else {
          alert('Error: ' + result.error);
        }
      } catch (err) {
        alert('Failed to force unlock.');
      }
    }
  });

  document.getElementById('btnTerminate').addEventListener('click', async () => {
    if (confirm('🚨 Terminate capsule and purge all media files?')) {
      try {
        const res = await fetch(`/api/capsules/${id}/manage?token=${token}`, { method: 'DELETE' });
        const result = await res.json();
        if (result.success) {
          alert('Capsule terminated.');
          window.location.href = '/';
        }
      } catch (err) {
        alert('Failed to delete capsule.');
      }
    }
  });

  async function fetchNotificationLogs() {
    const logsContainer = document.getElementById('logsContainer');
    if (logsContainer) {
      logsContainer.innerHTML = `<p style="color: var(--text-muted); font-size: 0.85rem;">Notice: Notification activity log recording is disabled.</p>`;
    }
  }
});

function copyInput(id) {
  const input = document.getElementById(id);
  if (!input) return;
  input.select();
  navigator.clipboard.writeText(input.value);
  alert('Link copied to clipboard!');
}
