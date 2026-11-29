
(() => {
  const elements = document.querySelectorAll(
    "h1, h2, h3, p, section, article, img, button, .card, .project, .container"
  );

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const siblings = [...entry.target.parentElement.children];
        const index = siblings.indexOf(entry.target);

        entry.target.style.transitionDelay = `${Math.min(index * 90, 450)}ms`;
        entry.target.classList.add("visible");

        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.1,
    rootMargin: "0px 0px -30px 0px"
  });

  elements.forEach((el) => {
    el.setAttribute("data-animate", "");
    observer.observe(el);
  });
})();
