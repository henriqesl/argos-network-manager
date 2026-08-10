import {
  useCallback,
  useEffect,
  useState,
} from "react";


export const WORKSPACE_SECTIONS = [
  "dashboard",
  "routers",
  "monitoring",
  "alerts",
  "audit",
  "settings",
];


function readSectionFromHash() {
  const section = window.location.hash
    .replace(/^#\/?/, "")
    .toLowerCase();

  return WORKSPACE_SECTIONS.includes(section)
    ? section
    : "dashboard";
}


export function useWorkspaceNavigation() {
  const [activeSection, setActiveSection] = useState(
    readSectionFromHash,
  );

  useEffect(() => {
    function handleHashChange() {
      setActiveSection(readSectionFromHash());
    }

    window.addEventListener(
      "hashchange",
      handleHashChange,
    );

    return () => {
      window.removeEventListener(
        "hashchange",
        handleHashChange,
      );
    };
  }, []);

  const navigate = useCallback((section) => {
    const nextSection = WORKSPACE_SECTIONS.includes(
      section,
    )
      ? section
      : "dashboard";

    if (window.location.hash !== `#${nextSection}`) {
      window.location.hash = nextSection;
    }

    setActiveSection(nextSection);
  }, []);

  return {
    activeSection,
    navigate,
  };
}
