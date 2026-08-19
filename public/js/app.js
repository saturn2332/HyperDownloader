document.addEventListener('DOMContentLoaded', () => {
    const downloadForm = document.getElementById('download-form');
    const pinUrlInput = document.getElementById('pin-url');
    const btnFetch = document.getElementById('btn-fetch');
    const urlError = document.getElementById('url-error');
    const errorText = document.getElementById('error-text');
    const loadingState = document.getElementById('loading-state');
    const previewSection = document.getElementById('preview-section');
    
    const mediaContent = document.getElementById('media-content');
    const pinTypeBadge = document.getElementById('pin-type-badge');
    const pinTitle = document.getElementById('pin-title');
    const pinDescription = document.getElementById('pin-description');
    const downloadButtonsContainer = document.getElementById('download-buttons-container');

    // ==========================================
    // TOAST / SNACKBAR SYSTEM
    // ==========================================
    const toastEl = document.getElementById('toast-notification');
    const toastIcon = toastEl.querySelector('.toast-icon');
    const toastMsg = toastEl.querySelector('.toast-message');
    let toastTimeout;

    function showToast(message, type = 'success') {
        clearTimeout(toastTimeout);
        
        // Reset classes
        toastEl.className = 'toast show';
        
        // Add type class
        if (type === 'success') {
            toastEl.classList.add('toast-success');
            toastIcon.className = 'fa-solid fa-circle-check toast-icon';
        } else if (type === 'error') {
            toastEl.classList.add('toast-error');
            toastIcon.className = 'fa-solid fa-circle-xmark toast-icon';
        } else {
            toastEl.classList.add('toast-info');
            toastIcon.className = 'fa-solid fa-circle-info toast-icon';
        }
        
        toastMsg.textContent = message;
        
        toastTimeout = setTimeout(() => {
            toastEl.classList.remove('show');
        }, 3000);
    }

    // ==========================================
    // CLIPBOARD PASTE FUNCTIONALITY
    // ==========================================
    const btnPaste = document.getElementById('btn-paste');
    if (btnPaste) {
        btnPaste.addEventListener('click', async () => {
            try {
                // Try reading clipboard text
                const text = await navigator.clipboard.readText();
                const trimmedText = text.trim();
                
                if (!trimmedText) {
                    showToast('Clipboard is empty!', 'error');
                    return;
                }
                
                if (trimmedText.includes('pinterest.com') || trimmedText.includes('pin.it')) {
                    pinUrlInput.value = trimmedText;
                    showToast('Pinterest link pasted successfully!', 'success');
                    hideError();
                } else {
                    showToast('Invalid link: Please copy a Pinterest URL.', 'error');
                }
            } catch (err) {
                console.error('Clipboard paste failed:', err);
                showToast('Clipboard access denied. Please paste manually.', 'error');
            }
        });
    }

    // ==========================================
    // INTERACTIVE GUIDE TABS SYSTEM
    // ==========================================
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.getAttribute('data-tab');
            
            // Toggle active buttons
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            // Toggle active content
            tabContents.forEach(content => {
                if (content.id === `tab-${targetTab}`) {
                    content.classList.add('active');
                } else {
                    content.classList.remove('active');
                }
            });
        });
    });

    // ==========================================
    // COLLAPSIBLE FAQ ACCORDION SYSTEM
    // ==========================================
    const faqQuestions = document.querySelectorAll('.faq-question');
    
    faqQuestions.forEach(q => {
        q.addEventListener('click', () => {
            const faqItem = q.parentElement;
            const faqAnswer = faqItem.querySelector('.faq-answer');
            const isActive = faqItem.classList.contains('active');
            
            // Close all other items
            document.querySelectorAll('.faq-item').forEach(item => {
                item.classList.remove('active');
                item.querySelector('.faq-answer').style.maxHeight = null;
            });
            
            // Toggle current item
            if (!isActive) {
                faqItem.classList.add('active');
                faqAnswer.style.maxHeight = faqAnswer.scrollHeight + 'px';
            }
        });
    });

    // Handle Form Submission
    downloadForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const url = pinUrlInput.value.trim();
        if (!url) return;

        // Simple validation
        if (!url.includes('pinterest.') && !url.includes('pin.it')) {
            showError('Please enter a valid Pinterest pin or video link.');
            return;
        }

        // Reset UI
        hideError();
        previewSection.classList.add('hidden');
        loadingState.classList.remove('hidden');
        btnFetch.disabled = true;

        try {
            const response = await fetch(`/api/extract?url=${encodeURIComponent(url)}`);
            const result = await response.json();

            loadingState.classList.add('hidden');
            btnFetch.disabled = false;

            if (result.success && result.data) {
                renderPreview(result.data);
            } else {
                showError(result.error || 'Failed to extract pin details. Please verify the URL.');
            }
        } catch (err) {
            console.error(err);
            loadingState.classList.add('hidden');
            btnFetch.disabled = false;
            showError('A network error occurred. Please check your connection and try again.');
        }
    });

    // ==========================================
    // MODAL DIALOG CONTROLLER (ABOUT, PRIVACY, TERMS, CONTACT)
    // ==========================================
    const modalTriggers = document.querySelectorAll('[data-modal]');
    const modalCloseButtons = document.querySelectorAll('[data-close]');
    const modalOverlays = document.querySelectorAll('.modal-overlay');

    function openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('hidden');
            document.body.style.overflow = 'hidden'; // Prevent background scrolling
        }
    }

    function closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('hidden');
            document.body.style.overflow = '';
        }
    }

    function closeAllModals() {
        modalOverlays.forEach(m => m.classList.add('hidden'));
        document.body.style.overflow = '';
    }

    modalTriggers.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const modalId = btn.getAttribute('data-modal');
            openModal(modalId);
        });
    });

    modalCloseButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const modalId = btn.getAttribute('data-close');
            closeModal(modalId);
        });
    });

    // Close on click outside modal-card
    modalOverlays.forEach(overlay => {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                overlay.classList.add('hidden');
                document.body.style.overflow = '';
            }
        });
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeAllModals();
        }
    });

    // Contact Form submission
    const contactForm = document.getElementById('contact-form');
    const contactSuccess = document.getElementById('contact-success');
    if (contactForm) {
        contactForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const submitBtn = document.getElementById('btn-submit-contact');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Sending...</span>';
            }

            setTimeout(() => {
                contactForm.reset();
                contactForm.classList.add('hidden');
                if (contactSuccess) {
                    contactSuccess.classList.remove('hidden');
                }
                showToast('Your message has been sent successfully!', 'success');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fa-regular fa-paper-plane"></i> <span>Send Message</span>';
                }
            }, 800);
        });
    }

    // Helper to sanitize filenames for downloading
    function sanitizeFilename(title, defaultName) {
        if (!title) return defaultName;
        let clean = title.trim().toLowerCase()
            .replace(/[^a-z0-9\s-_]/g, '') // Remove special chars
            .replace(/\s+/g, '-'); // Replace spaces with hyphens
        if (clean.length > 60) clean = clean.substring(0, 60);
        return clean || defaultName;
    }

    // UI Feedback Helpers
    function showError(message) {
        errorText.textContent = message;
        urlError.classList.remove('hidden');
    }

    function hideError() {
        urlError.classList.add('hidden');
    }

    // Render Preview Logic
    function renderPreview(data) {
        mediaContent.innerHTML = '';
        downloadButtonsContainer.innerHTML = '';

        // Title and description
        pinTitle.textContent = data.title || 'Pinterest Pin';
        pinDescription.textContent = data.description || 'No description provided.';
        
        const baseFilename = sanitizeFilename(data.title, `pinterest_${data.id}`);

        if (data.mediaType === 'video') {
            pinTypeBadge.textContent = 'Video Pin';
            pinTypeBadge.style.background = 'rgba(230, 0, 35, 0.15)';
            pinTypeBadge.style.color = '#ff2a4b';
            
            const mainMedia = data.media[0];
            
            if (mainMedia.isEmbed) {
                // Create iframe for embedded videos
                const iframe = document.createElement('iframe');
                iframe.src = mainMedia.url;
                iframe.className = 'preview-video';
                iframe.style.border = 'none';
                iframe.style.aspectRatio = '16/9';
                iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
                iframe.allowFullscreen = true;
                mediaContent.appendChild(iframe);

                // Add link button to open original embed site
                const extBtn = document.createElement('a');
                extBtn.className = 'btn-download';
                extBtn.style.background = 'rgba(37, 99, 235, 0.08)';
                extBtn.style.borderColor = 'rgba(37, 99, 235, 0.2)';
                extBtn.href = mainMedia.url;
                extBtn.target = '_blank';
                extBtn.innerHTML = `
                    <div class="btn-download-title">
                        <i class="fa-solid fa-up-right-from-square"></i>
                        <span>Open on ${mainMedia.providerName}</span>
                    </div>
                    <span class="btn-download-meta">LINK</span>
                `;
                downloadButtonsContainer.appendChild(extBtn);
            } else {
                // Create Video element
                const videoEl = document.createElement('video');
                videoEl.className = 'preview-video';
                videoEl.controls = true;
                videoEl.src = mainMedia.url;
                if (mainMedia.thumbnail) {
                    videoEl.poster = mainMedia.thumbnail;
                }
                mediaContent.appendChild(videoEl);

                // Add download buttons
                if (mainMedia.allFormats && mainMedia.allFormats.length > 0) {
                    mainMedia.allFormats.forEach((format) => {
                        const qualityName = format.quality.replace('V_', '');
                        createDownloadButton(
                            format.url, 
                            `${baseFilename}_${qualityName}.mp4`, 
                            `Download Video (${qualityName})`, 
                            'fa-video'
                        );
                    });
                } else {
                    createDownloadButton(
                        mainMedia.url, 
                        `${baseFilename}.mp4`, 
                        'Download Video (MP4)', 
                        'fa-video'
                    );
                }
            }

        } else if (data.mediaType === 'carousel') {
            pinTypeBadge.textContent = 'Carousel / Story Pin';
            pinTypeBadge.style.background = 'rgba(125, 18, 255, 0.15)';
            pinTypeBadge.style.color = '#c084fc';
            
            let currentSlide = 0;
            const items = data.media;

            // Carousel DOM container
            const carouselWrapper = document.createElement('div');
            carouselWrapper.className = 'carousel-wrapper';

            const slideContainer = document.createElement('div');
            slideContainer.className = 'carousel-slide-container';

            // Navigation Buttons
            const prevBtn = document.createElement('button');
            prevBtn.className = 'carousel-nav-btn prev';
            prevBtn.innerHTML = '<i class="fa-solid fa-chevron-left"></i>';
            
            const nextBtn = document.createElement('button');
            nextBtn.className = 'carousel-nav-btn next';
            nextBtn.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';

            // Dot indicator container
            const dotsContainer = document.createElement('div');
            dotsContainer.className = 'carousel-dots';

            carouselWrapper.appendChild(slideContainer);
            if (items.length > 1) {
                carouselWrapper.appendChild(prevBtn);
                carouselWrapper.appendChild(nextBtn);
                carouselWrapper.appendChild(dotsContainer);
            }
            mediaContent.appendChild(carouselWrapper);

            // Helper to update slider view
            const updateSlider = () => {
                slideContainer.innerHTML = '';
                const item = items[currentSlide];

                if (item.type === 'video') {
                    const videoEl = document.createElement('video');
                    videoEl.className = 'preview-video';
                    videoEl.controls = true;
                    videoEl.src = item.url;
                    if (item.thumbnail) videoEl.poster = item.thumbnail;
                    slideContainer.appendChild(videoEl);
                } else {
                    const imgEl = document.createElement('img');
                    imgEl.className = 'preview-image';
                    imgEl.src = item.url;
                    slideContainer.appendChild(imgEl);
                }

                // Update Dots
                dotsContainer.querySelectorAll('.carousel-dot').forEach((dot, idx) => {
                    if (idx === currentSlide) dot.classList.add('active');
                    else dot.classList.remove('active');
                });

                // Update Dynamic active slide download buttons
                updateCarouselDownloadButtons();
            };

            // Generate Dots
            items.forEach((_, idx) => {
                const dot = document.createElement('div');
                dot.className = `carousel-dot ${idx === 0 ? 'active' : ''}`;
                dot.addEventListener('click', () => {
                    currentSlide = idx;
                    updateSlider();
                });
                dotsContainer.appendChild(dot);
            });

            // Slide Navigation Actions
            prevBtn.addEventListener('click', () => {
                currentSlide = (currentSlide - 1 + items.length) % items.length;
                updateSlider();
            });

            nextBtn.addEventListener('click', () => {
                currentSlide = (currentSlide + 1) % items.length;
                updateSlider();
            });

            // Dynamic download button update function
            const updateCarouselDownloadButtons = () => {
                downloadButtonsContainer.innerHTML = '';
                const activeItem = items[currentSlide];
                const activeExt = activeItem.type === 'video' ? 'mp4' : 'jpg';
                
                // Active Slide Download Button
                createDownloadButton(
                    activeItem.url,
                    `${baseFilename}_page_${currentSlide + 1}.${activeExt}`,
                    `Download Active Page (${currentSlide + 1} / ${items.length})`,
                    activeItem.type === 'video' ? 'fa-video' : 'fa-image',
                    true
                );

                // Download all pages helper
                if (items.length > 1) {
                    const allPagesHeader = document.createElement('div');
                    allPagesHeader.style.marginTop = '1rem';
                    allPagesHeader.style.fontSize = '0.9rem';
                    allPagesHeader.style.fontWeight = '600';
                    allPagesHeader.style.color = 'var(--text-muted)';
                    allPagesHeader.textContent = 'All Carousel Pages:';
                    downloadButtonsContainer.appendChild(allPagesHeader);

                    const gridContainer = document.createElement('div');
                    gridContainer.style.display = 'grid';
                    gridContainer.style.gridTemplateColumns = 'repeat(2, 1fr)';
                    gridContainer.style.gap = '0.5rem';
                    gridContainer.style.marginTop = '0.5rem';

                    items.forEach((item, idx) => {
                        const itemExt = item.type === 'video' ? 'mp4' : 'jpg';
                        const itemBtn = document.createElement('a');
                        itemBtn.className = 'btn-download';
                        itemBtn.style.padding = '0.65rem 0.75rem';
                        itemBtn.style.fontSize = '0.85rem';
                        itemBtn.href = `/api/download?url=${encodeURIComponent(item.url)}&filename=${encodeURIComponent(`${baseFilename}_page_${idx + 1}.${itemExt}`)}`;
                        itemBtn.innerHTML = `
                            <div class="btn-download-title">
                                <i class="fa-solid ${item.type === 'video' ? 'fa-video' : 'fa-image'}"></i>
                                <span>Page ${idx + 1}</span>
                            </div>
                            <span class="btn-download-meta">${itemExt.toUpperCase()}</span>
                        `;
                        gridContainer.appendChild(itemBtn);
                    });
                    downloadButtonsContainer.appendChild(gridContainer);
                }
            };

            // First render slider
            updateSlider();

        } else {
            // Fallback for single image (though backend shouldn't return it)
            const errEl = document.createElement('p');
            errEl.style.color = 'var(--text-muted)';
            errEl.style.fontSize = '1.1rem';
            errEl.textContent = 'This media format is not supported. Only video pins can be downloaded.';
            mediaContent.appendChild(errEl);
        }

        // Show Preview Section
        previewSection.classList.remove('hidden');
        
        // Smooth scroll to preview
        previewSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // Helper to generate download links
    function createDownloadButton(url, filename, label, iconClass, isPrimary = false) {
        const downloadUrl = `/api/download?url=${encodeURIComponent(url)}&filename=${encodeURIComponent(filename)}`;
        
        const a = document.createElement('a');
        a.className = 'btn-download';
        if (isPrimary) {
            a.style.background = 'rgba(230, 0, 35, 0.08)';
            a.style.borderColor = 'rgba(230, 0, 35, 0.2)';
        }
        a.href = downloadUrl;
        a.download = filename;
        
        const ext = filename.split('.').pop().toUpperCase();

        a.innerHTML = `
            <div class="btn-download-title">
                <i class="fa-solid ${iconClass}"></i>
                <span>${label}</span>
            </div>
            <span class="btn-download-meta">${ext}</span>
        `;
        downloadButtonsContainer.appendChild(a);
    }

    // Intercept clicks on download buttons for dynamic blob downloader
    document.addEventListener('click', async (e) => {
        const btn = e.target.closest('.btn-download');
        if (!btn) return;
        
        // If it's a target="_blank" link (external watch link), let browser handle it normally
        if (btn.getAttribute('target') === '_blank') return;
        
        e.preventDefault();
        
        const href = btn.getAttribute('href');
        if (!href) return;
        
        try {
            const urlObj = new URL(href, window.location.origin);
            const filename = urlObj.searchParams.get('filename') || 'download';
            await performBlobDownload(href, filename, btn);
        } catch(err) {
            console.error("Link handling error:", err);
        }
    });

    async function performBlobDownload(downloadUrl, filename, buttonEl) {
        const originalContent = buttonEl.innerHTML;
        try {
            // Disable button and show spinner
            buttonEl.style.pointerEvents = 'none';
            buttonEl.style.opacity = '0.7';
            
            const titleSpan = buttonEl.querySelector('.btn-download-title span');
            const iconEl = buttonEl.querySelector('.btn-download-title i');
            
            if (titleSpan && iconEl) {
                titleSpan.textContent = 'Downloading...';
                iconEl.className = 'fa-solid fa-spinner fa-spin';
            }

            const res = await fetch(downloadUrl);
            if (!res.ok) {
                const errJson = await res.json().catch(() => ({}));
                throw new Error(errJson.error || `HTTP error ${res.status}`);
            }

            const blob = await res.blob();
            const blobUrl = URL.createObjectURL(blob);
            
            const tempLink = document.createElement('a');
            tempLink.href = blobUrl;
            tempLink.download = filename;
            document.body.appendChild(tempLink);
            tempLink.click();
            document.body.removeChild(tempLink);
            
            // Clean up
            setTimeout(() => URL.revokeObjectURL(blobUrl), 200);
            
            // Restore button
            buttonEl.innerHTML = originalContent;
            buttonEl.style.pointerEvents = 'auto';
            buttonEl.style.opacity = '1';
        } catch (err) {
            console.error("Download failed:", err);
            showError(`Download failed: ${err.message}. Please try again.`);
            
            // Restore button
            buttonEl.innerHTML = originalContent;
            buttonEl.style.pointerEvents = 'auto';
            buttonEl.style.opacity = '1';
        }
    }
});

