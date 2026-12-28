// Gallery configuration
const PHOTOS_PER_PAGE = 6;
let allPhotos = [];
let currentPage = 1;
let totalPages = 1;
let currentPreviewIndex = -1;
let activePhotos = []; // tracks which photo set (gallery or hero) is active in the preview modal

// Hero slider configuration
const heroPhotos = [
  { src: "./assets/images/hero/hero1.jpeg", tag: "Hlavná budova" },
  { src: "./assets/images/hero/hero2.jpg", tag: "Uvítací plagát" },
];
let heroIndex = 0;

// Initialize gallery on page load
document.addEventListener("DOMContentLoaded", () => {
  loadGalleryPhotos();
  setupPagination();
  setupGalleryResize();
  setupPreviewModal();
  initHeroSlider();
});

// Load photos from JSON file
async function loadGalleryPhotos() {
  try {
    const response = await fetch("./assets/json/gallery.json");

    if (!response.ok) {
      // Fallback if fetch fails - show placeholder message
      const container = document.getElementById("fotogallery-con");
      container.innerHTML =
        '<p class="col-span-full text-center text-gray-500 py-8">Fotografie budú doplnené neskôr</p>';
      return;
    }

    const photosData = await response.json();

    allPhotos = photosData
      .filter((item) => item && typeof item.path === "string" && item.path.trim())
      .map((item) => ({
        // Keep paths relative so the same data works at a GitHub Pages project URL.
        src: item.path.trim(),
        tag: typeof item.name === "string" ? item.name.trim() : "",
      }));

    if (allPhotos.length === 0) {
      const container = document.getElementById("fotogallery-con");
      container.innerHTML = '<p class="col-span-full text-center text-gray-500 py-8">Fotografií nie sú dostupné</p>';
      return;
    }

    totalPages = Math.ceil(allPhotos.length / PHOTOS_PER_PAGE);
    renderGalleryPage(1);
    updatePaginationButtons();
  } catch (error) {
    console.log("Gallery JSON not accessible - using placeholder mode");
    const container = document.getElementById("fotogallery-con");
    container.innerHTML = '<p class="col-span-full text-center text-gray-500 py-8">Fotografie budú doplnené neskôr</p>';
  }
}

// Render current page of photos
function renderGalleryPage(page) {
  currentPage = page;
  const container = document.getElementById("fotogallery-con");

  if (!container) return;

  container.innerHTML = "";

  const startIdx = (page - 1) * PHOTOS_PER_PAGE;
  const endIdx = startIdx + PHOTOS_PER_PAGE;
  const pagePhotos = allPhotos.slice(startIdx, endIdx);

  pagePhotos.forEach((photo) => {
    const photoEl = document.createElement("div");
    photoEl.className = "group relative overflow-hidden rounded-2xl aspect-square cursor-pointer";
    const skeleton = document.createElement("div");
    skeleton.className = "skeleton absolute inset-0 rounded-2xl";
    const image = document.createElement("img");
    image.src = photo.src;
    image.alt = photo.tag || "Fotografia z galérie jaslí";
    image.loading = "lazy";
    image.decoding = "async";
    image.className = "gallery-img relative w-full h-full object-cover transition-transform duration-500 group-hover:scale-110";
    image.addEventListener("load", () => {
      image.classList.add("loaded");
      skeleton.remove();
    }, { once: true });
    image.addEventListener("error", () => {
      photoEl.remove();
      allPhotos = allPhotos.filter((item) => item !== photo);
      totalPages = Math.max(1, Math.ceil(allPhotos.length / PHOTOS_PER_PAGE));
      if (currentPage > totalPages) currentPage = totalPages;
      if (allPhotos.length === 0) {
        container.innerHTML = '<p class="col-span-full text-center text-gray-500 py-8">Fotografie sa nepodarilo načítať</p>';
      } else {
        renderGalleryPage(currentPage);
      }
      updatePaginationButtons();
    }, { once: true });
    photoEl.append(skeleton, image);
    if (photo.tag) {
      const caption = document.createElement("div");
      caption.className = "absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4";
      const label = document.createElement("span");
      label.className = "text-white font-medium select-none pointer-events-none";
      label.textContent = photo.tag;
      caption.appendChild(label);
      photoEl.appendChild(caption);
    }

    photoEl.addEventListener("click", () => openPreview(photo, allPhotos));
    container.appendChild(photoEl);
  });

  updateGallerySpacers(pagePhotos.length);

}

// Keep at least two grid rows without inserting gaps between real photos.
function updateGallerySpacers(photoCount) {
  const container = document.getElementById("fotogallery-con");
  if (!container) return;
  container.querySelectorAll(".gallery-spacer").forEach((spacer) => spacer.remove());

  const columns = window.innerWidth >= 1024 ? 3 : window.innerWidth >= 640 ? 2 : 1;
  const minimumSlots = columns * 2;
  const spacerCount = Math.max(0, minimumSlots - photoCount);
  for (let i = 0; i < spacerCount; i += 1) {
    const spacer = document.createElement("div");
    spacer.className = "gallery-spacer aspect-square";
    spacer.setAttribute("aria-hidden", "true");
    container.appendChild(spacer);
  }
}

function setupGalleryResize() {
  let resizeScheduled = false;
  window.addEventListener("resize", () => {
    if (resizeScheduled) return;
    resizeScheduled = true;
    window.requestAnimationFrame(() => {
      resizeScheduled = false;
      const visiblePhotoCount = Math.min(
        PHOTOS_PER_PAGE,
        Math.max(0, allPhotos.length - (currentPage - 1) * PHOTOS_PER_PAGE),
      );
      updateGallerySpacers(visiblePhotoCount);
    });
  }, { passive: true });
}

// Setup pagination functionality
function setupPagination() {
  const pagination = document.getElementById("gallery-pagination");
  if (!pagination) return;
  pagination.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-page]");
    if (!button) return;
    const page = Number(button.dataset.page);
    if (Number.isInteger(page) && page >= 1 && page <= totalPages) {
      renderGalleryPage(page);
      updatePaginationButtons();
    }
  });
}

// Update pagination button states
function updatePaginationButtons() {
  const pagination = document.getElementById("gallery-pagination");
  if (!pagination) return;
  pagination.replaceChildren();
  pagination.style.display = totalPages <= 1 ? "none" : "flex";
  if (totalPages <= 1) return;

  const makeButton = (label, page, ariaLabel) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.page = String(page);
    button.setAttribute("aria-label", ariaLabel);
    button.className = "cursor-pointer select-none min-w-10 h-10 px-3 rounded-full flex items-center justify-center transition-colors shadow-sm";
    button.textContent = label;
    return button;
  };
  pagination.appendChild(makeButton("‹", currentPage > 1 ? currentPage - 1 : totalPages, "Predchádzajúca strana"));
  for (let page = 1; page <= totalPages; page += 1) {
    const button = makeButton(String(page), page, `Strana ${page}`);
    if (page === currentPage) {
      button.classList.add("bg-[var(--primary-color)]", "text-white");
      button.setAttribute("aria-current", "page");
    } else {
      button.classList.add("bg-white", "text-[var(--dark-text-color)]", "hover:bg-[var(--primary-color)]", "hover:text-white");
    }
    pagination.appendChild(button);
  }
  pagination.appendChild(makeButton("›", currentPage < totalPages ? currentPage + 1 : 1, "Ďalšia strana"));
}

// Setup preview modal
function setupPreviewModal() {
  const modal = document.getElementById("photo-preview-modal");
  if (modal) {
    // Click outside to close
    modal.addEventListener("click", (e) => {
      if (e.target.id !== "preview-image" && !e.target.closest("button")) closePreview();
    });

    // Escape key to close
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal.classList.contains("hidden")) {
        closePreview();
      }
    });
  }
}

// Open preview modal
// photosArray lets the modal know which photo set is active (gallery photos or hero photos),
// so next/prev navigation stays within the correct set.
function openPreview(photo, photosArray = allPhotos) {
  const modal = document.getElementById("photo-preview-modal");
  if (!modal) return;

  activePhotos = photosArray;
  currentPreviewIndex = activePhotos.findIndex((p) => p.src === photo.src);

  const img = modal.querySelector("#preview-image");
  const tag = modal.querySelector("#preview-tag");

  img.src = photo.src;
  img.alt = photo.tag;
  tag.textContent = photo.tag;

  modal.classList.remove("hidden");
}

// Go to next photo in preview (wraps to first after the last)
function goToNextPhoto() {
  if (activePhotos.length === 0) return;
  currentPreviewIndex = (currentPreviewIndex + 1) % activePhotos.length;
  openPreview(activePhotos[currentPreviewIndex], activePhotos);
}

// Go to previous photo in preview (wraps to last after the first)
function goToPreviousPhoto() {
  if (activePhotos.length === 0) return;
  currentPreviewIndex = (currentPreviewIndex - 1 + activePhotos.length) % activePhotos.length;
  openPreview(activePhotos[currentPreviewIndex], activePhotos);
}

// Close preview modal
function closePreview() {
  const modal = document.getElementById("photo-preview-modal");
  if (modal) {
    modal.classList.add("hidden");
    currentPreviewIndex = -1;
  }
}

// Hero image slider - rotates image every 5 seconds, opens preview modal on click
function initHeroSlider() {
  const heroImg = document.getElementById("hero-image");
  if (!heroImg || heroPhotos.length === 0) return;

  // Preload all hero images so the crossfade never shows a blank frame
  heroPhotos.forEach((p) => {
    const img = new Image();
    img.src = p.src;
  });

  heroImg.addEventListener("click", () => openPreview(heroPhotos[heroIndex], heroPhotos));

  if (heroPhotos.length <= 1) return;

  // Respect users who prefer reduced motion - skip auto-rotation
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  setInterval(() => {
    heroIndex = (heroIndex + 1) % heroPhotos.length;
    heroImg.style.opacity = "0";
    setTimeout(() => {
      heroImg.src = heroPhotos[heroIndex].src;
      heroImg.style.opacity = "1";
    }, 350);
  }, 8000);
}

// Mobile menu toggle
document.addEventListener("DOMContentLoaded", () => {
  setupScrollSpy();
});

// Highlight the navigation item for the section currently in view.
function setupScrollSpy() {
  const navLinks = Array.from(document.querySelectorAll('#global-header a[href^="#"]'))
    .filter((link) => link.getAttribute("href").length > 1);
  const sections = navLinks
    .map((link) => document.getElementById(link.getAttribute("href").slice(1)))
    .filter((section, index, list) => section && list.indexOf(section) === index);
  if (!sections.length) return;

  const setActiveSection = (sectionId) => {
    navLinks.forEach((link) => {
      const active = link.getAttribute("href") === `#${sectionId}`;
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  };

  let scheduled = false;
  const updateActiveSection = () => {
    scheduled = false;
    // Keep the last section that crossed this line active, including in any gap.
    const marker = window.scrollY + document.getElementById("global-header").offsetHeight + 24;
    let activeSection = null;
    sections.forEach((section) => {
      if (section.getBoundingClientRect().top + window.scrollY <= marker) activeSection = section;
    });
    if (activeSection) setActiveSection(activeSection.id);
    else navLinks.forEach((link) => link.removeAttribute("aria-current"));
  };
  const scheduleUpdate = () => {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(updateActiveSection);
  };
  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate);
  updateActiveSection();
}

document.addEventListener("DOMContentLoaded", () => {
  const mobileMenuToggle = document.getElementById("mobile-menu-toggle");
  const mobileMenu = document.getElementById("mobile-menu");

  if (mobileMenuToggle && mobileMenu) {
    mobileMenuToggle.addEventListener("click", () => {
      const isOpen = mobileMenu.classList.toggle("open");
      mobileMenuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    // Close menu when clicking on a link
    const menuLinks = mobileMenu.querySelectorAll("a");
    menuLinks.forEach((link) => {
      link.addEventListener("click", () => {
        mobileMenu.classList.remove("open");
        mobileMenuToggle.setAttribute("aria-expanded", "false");
      });
    });

    // Close menu when clicking outside
    document.addEventListener("click", (e) => {
      if (
        !mobileMenu.contains(e.target) &&
        !mobileMenuToggle.contains(e.target) &&
        mobileMenu.classList.contains("open")
      ) {
        mobileMenu.classList.remove("open");
        mobileMenuToggle.setAttribute("aria-expanded", "false");
      }
    });
  }
});

// Kopírovanie e-mailu a telefónu do schránky
document.addEventListener("DOMContentLoaded", () => {
  const copyButtons = document.querySelectorAll(".copy-btn");

  copyButtons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const textToCopy = btn.getAttribute("data-copy");
      if (!textToCopy) return;

      try {
        await navigator.clipboard.writeText(textToCopy);
      } catch (err) {
        // Fallback pre staršie prehliadače
        const tempInput = document.createElement("input");
        tempInput.value = textToCopy;
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand("copy");
        document.body.removeChild(tempInput);
      }

      const icon = btn.querySelector("i");
      const originalClass = icon.className;
      const originalLabel = btn.getAttribute("aria-label");

      icon.className = "fa-solid fa-check text-green-500 text-sm";
      btn.setAttribute("aria-label", "Skopírované");

      setTimeout(() => {
        icon.className = originalClass;
        btn.setAttribute("aria-label", originalLabel);
      }, 1500);
    });
  });
});

// Automatický rok v pätičke
document.addEventListener("DOMContentLoaded", () => {
  const yearEl = document.getElementById("current-year");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }
});

// Legal pages toggle (Privacy Policy & Terms of Use)
document.addEventListener("DOMContentLoaded", () => {
  const mainSections = ["hero", "o-nas", "fotogaleria", "stravovanie", "cennik", "informacie", "dokumenty", "kontakt"];
  const legalSections = ["ochrana-udajov", "podmienky-pouzivania"];

  const showPageForHash = (hash) => {
    const legalPage = legalSections.includes(hash) ? hash : null;
    mainSections.forEach((sectionId) => {
      const section = document.getElementById(sectionId);
      if (section) section.classList.toggle("hidden", Boolean(legalPage));
    });
    legalSections.forEach((sectionId) => {
      const section = document.getElementById(sectionId);
      if (section) section.classList.toggle("hidden", sectionId !== legalPage);
    });
  };

  document.addEventListener("click", (e) => {
    const link = e.target.closest("a[href^='#']");
    if (!link) return;

    const hash = link.getAttribute("href").substring(1);
    if (legalSections.includes(hash)) {
      e.preventDefault();
      if (window.location.hash !== `#${hash}`) {
        window.history.pushState(null, "", `#${hash}`);
      }
      showPageForHash(hash);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (hash) {
      showPageForHash(hash);
    }
  });

  const syncPageToHash = () => showPageForHash(window.location.hash.substring(1));
  window.addEventListener("hashchange", syncPageToHash);
  window.addEventListener("popstate", syncPageToHash);
  syncPageToHash();
});
