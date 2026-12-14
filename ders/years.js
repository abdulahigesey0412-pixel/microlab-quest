// Courses by year, from the MUST College of Oral and Dental Surgery Program Specification 2025–2026
// (PDF pages 14 to 23). id = data/<id>.json when the course has content; codes as the plan prints them.
window.YEARS = [
  {n: 1, courses: [
    ["gchem", "General Chemistry", "GCHEM 101"], ["phys", "Physics", "PHYS 101"],
    ["biol", "Cell Biology and Genetics", "BIOL 101"], ["hdent", "Human Dentition", "HDENT 101 · 102"],
    ["ganat", "General Anatomy", "GANAT 102"], ["bichem", "Biochemistry", "BICHEM 102"],
    ["hist", "General Histology", "HIST 102"], ["gphys1", "General Physiology", "GPHYS 102"]]},
  {n: 2, courses: [
    ["anat", "Head and Neck Anatomy", "ANAT 201"], ["oralbio", "Oral Biology", "OBIOL 201 · 202"],
    ["dmat", "Dental Biomaterials", "DMAT 201 · 202"], ["patho", "General Pathology", "GPATH 201 · 202"],
    ["physio", "General Physiology", "GPHYS 201"], ["micro", "General Microbiology", "MICBIO 202"],
    ["infec", "Infection Control", "INFEC 202"], ["pharm", "Pharmacology", "PHARM 202"]]},
  {n: 3, courses: [
    ["opath", "Oral and Maxillofacial Pathology", "OPATH 301 · 302"], ["removable", "Removable Prosthodontics", "RPROTH 301 · 302"],
    ["fixed", "Fixed Prosthodontics", "FPROTH 301 · 302"], ["operative", "Operative Dentistry", "OPDENT 301 · 302"],
    ["gsurg", "General Surgery", "GSURG 301 · 302"], ["gmed", "General Medicine", "DGMED 301 · 302"],
    ["apharm", "Applied Pharmacology", "APHARM 301"], ["orad", "Oral and Maxillofacial Radiology", "ORAD 302 · 401"]]},
  {n: 4, courses: [
    ["ortho", "Orthodontics", "ORTHO 401 · 402"], ["removable4", "Removable Prosthodontics", "RPROTH 401 · 402"],
    ["fixed4", "Fixed Prosthodontics", "FPROTH 401 · 402"], ["operative4", "Operative Dentistry", "OPDENT 401 · 402"],
    ["endo", "Endodontics", "ENDO 401 · 402"], ["odiag", "Oral Diagnosis", "ODIAG 401 · 402"],
    ["osurg", "Oral Surgery", "OSURG 401 · 402"], ["omed", "Oral Medicine", "OMED 401 · 402"],
    ["codent", "Community Dentistry", "CODENT 402"]]},
  {n: 5, courses: [
    ["omed5", "Oral Medicine", "OMED 501 · 502"], ["perio", "Periodontics", "PERIO 501 · 502"],
    ["pedo", "Pediatric Dentistry", "PEDO 501 · 502"], ["osurg5", "Oral Surgery", "OSURG 501 · 502"],
    ["removable5", "Removable Prosthodontics", "RPROTH 501 · 502"], ["fixed5", "Fixed Prosthodontics", "FPROTH 501 · 502"],
    ["operative5", "Operative Dentistry", "OPDENT 501 · 502"], ["endo5", "Endodontics", "ENDO 501 · 502"],
    ["imp", "Basics of Implantology", "IMP 502"]]}
];
// One colour and a two letter mark per live course.
window.COURSE_STYLE = {
  micro:     {c: "#1B7A58", k: "Mi"},
  patho:     {c: "#A3273A", k: "Pa"},
  physio:    {c: "#3A4FB0", k: "Ph"},
  oralbio:   {c: "#9A6A0E", k: "Ob"},
  fixed:     {c: "#1F7A8C", k: "Fp"},
  removable: {c: "#A83E74", k: "Rp"},
  operative: {c: "#B8531A", k: "Op"}
};
