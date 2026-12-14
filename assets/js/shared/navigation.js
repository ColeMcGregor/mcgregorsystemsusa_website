/**
 * Shared desktop and mobile navigation behavior.
 * Presentation is defined in assets/css/components/header.css.
 */

export function initializeNavigation(navigation) {
    if (!navigation) return;

    initializeMobileNavigation(navigation);
    initializeDesktopDropdowns(navigation);
}

function initializeMobileNavigation(navigation) {
    const toggle = navigation.querySelector("#mobileMenu");
    const links = navigation.querySelector("#navlinks");

    if (!toggle || !links) return;

    const setOpen = (open) => {
        navigation.classList.toggle("open", open);
        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute(
            "aria-label",
            open ? "Close navigation menu" : "Open navigation menu"
        );
        toggle.querySelector("span").textContent = open ? "×" : "☰";
    };

    toggle.addEventListener("click", () => {
        setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    // Close the menu when the visitor follows a navigation link.
    links.addEventListener("click", (event) => {
        if (event.target.closest("a")) setOpen(false);
    });

    // Escape closes the menu and returns keyboard focus to its button.
    navigation.addEventListener("keydown", (event) => {
        if (
            event.key !== "Escape" ||
            !navigation.classList.contains("open")
        ) {
            return;
        }

        setOpen(false);
        toggle.focus();
    });

    // Clicks outside the navigation also close an open menu.
    document.addEventListener("click", (event) => {
        if (
            navigation.classList.contains("open") &&
            !navigation.contains(event.target)
        ) {
            setOpen(false);
        }
    });

    // Ensure the mobile state does not persist when switching to desktop layout.
    const desktopLayout = window.matchMedia("(min-width: 901px)");

    desktopLayout.addEventListener("change", (event) => {
        if (event.matches) setOpen(false);
    });
}

function initializeDesktopDropdowns(navigation) {
    const dropdowns = navigation.querySelectorAll(".nav-dropdown");

    if (!dropdowns.length) return;

    const desktopLayout = window.matchMedia("(min-width: 901px)");

    for (const dropdown of dropdowns) {
        const trigger = dropdown.querySelector(".nav-dropdown-trigger");
        const menu = dropdown.querySelector(".nav-dropdown-menu");

        if (!trigger || !menu) continue;

        let pointerInside = false;
        let dismissed = false;

        const setOpen = (open) => {
            menu.hidden = !open;
        };

        const updateVisibility = () => {
            const focusInside = dropdown.contains(document.activeElement);

            setOpen(
                desktopLayout.matches &&
                !dismissed &&
                (pointerInside || focusInside)
            );
        };

        dropdown.addEventListener("pointerenter", (event) => {
            if (!desktopLayout.matches || event.pointerType === "touch") {
                return;
            }

            pointerInside = true;
            dismissed = false;
            updateVisibility();
        });

        dropdown.addEventListener("pointerleave", () => {
            pointerInside = false;

            if (!dropdown.contains(document.activeElement)) {
                dismissed = false;
            }

            updateVisibility();
        });

        // Keyboard users can reach the submenu without changing the
        // Services link's normal navigation behavior.
        dropdown.addEventListener("focusin", () => {
            updateVisibility();
        });

        dropdown.addEventListener("focusout", (event) => {
            if (dropdown.contains(event.relatedTarget)) {
                return;
            }

            dismissed = false;

            setOpen(
                desktopLayout.matches &&
                pointerInside
            );
        });

        // Escape dismisses hover content without requiring pointer movement.
        document.addEventListener("keydown", (event) => {
            if (event.key !== "Escape" || menu.hidden) {
                return;
            }

            dismissed = true;

            if (menu.contains(document.activeElement)) {
                trigger.focus();
            }

            setOpen(false);
            event.preventDefault();
        });

        document.addEventListener("pointerdown", (event) => {
            if (!dropdown.contains(event.target)) {
                pointerInside = false;
                dismissed = true;
                setOpen(false);
            }
        });

        desktopLayout.addEventListener("change", () => {
            if (
                !desktopLayout.matches &&
                menu.contains(document.activeElement)
            ) {
                trigger.focus();
            }

            pointerInside = false;
            dismissed = false;
            setOpen(false);
        });
    }
}