// Courses by year, from the MUST College of Oral and Dental Surgery "Courses Study Plan & Scientific Content"
// (scanned PDF, pages 2 to 7). Codes and credit hours as the plan prints them.
// Course row: [id, name, code, [credit hours in the first semester, in the second]]; null = not taught that semester.
// id = data/<id>.json when the course has content. cr = the plan's printed credit total per semester.
window.YEARS = [
  {n: 1, sem: ["101", "102"], cr: [16, 15], courses: [
    ["hdent", "Human Dentition", "HDENT 101 · 102", [3, 3]],
    ["gchem", "General Chemistry", "GCHEM 101", [2, null]], ["phys", "Physics", "PHYS 101", [2, null]],
    ["biol", "Cell Biology and Genetics", "BIOL 101", [2, null]],
    ["ganat", "General Anatomy", "GANAT 102", [null, 2]], ["gphys1", "General Physiology", "GPHYS 102", [null, 1]],
    ["bichem", "Biochemistry", "BICHEM 102", [null, 2]], ["hist", "General Histology", "HIST 102", [null, 2]],
    ["uarab", "Arabic Language", "UARAB 101", [2, null]], ["ucomp", "Computer Science Skills", "UCOMP 101", [2, null]],
    ["uengl", "English Language Skills", "UENGL 101", [null, 2]],
    ["elec1", "Elective courses", "Electives", [3, 3]]]},
  {n: 2, sem: ["201", "202"], cr: [18, 15], courses: [
    ["anat", "Head and Neck Anatomy", "ANAT 201", [3, null]], ["oralbio", "Oral Biology", "OBIOL 201 · 202", [3, 3]],
    ["dmat", "Dental Biomaterials", "DMAT 201 · 202", [2, 3]], ["patho", "General Pathology", "GPATH 201 · 202", [2, 2]],
    ["physio", "General Physiology", "GPHYS 201", [2, null]], ["micro", "General Microbiology", "MICBIO 202", [null, 3]],
    ["infec", "Infection Control", "INFEC 202", [null, 2]], ["pharm", "Pharmacology", "PHARM 202", [null, 2]],
    ["ureq", "Elective University Requirements (three courses)", "University electives", [6, null]]]},
  {n: 3, sem: ["301", "302"], cr: [18, 18], courses: [
    ["opath", "Oral and Maxillofacial Pathology", "OPATH 301 · 302", [3, 3]],
    ["removable", "Technology of Removable Prosthodontics", "RPROTH 301 · 302", [3, 3]],
    ["fixed", "Technology of Fixed Prosthodontics", "FPROTH 301 · 302", [3, 3]],
    ["operative", "Technology of Operative Dentistry", "OPDENT 301 · 302", [3, 3]],
    ["gsurg", "General Surgery (302: with ENT and Ophthalmology)", "GSURG 301 · 302", [2, 2]],
    ["gmed", "General Medicine (302: with Dermatology)", "DGMED 301 · 302", [2, 2]],
    ["apharm", "Applied Pharmacology", "APHARM 301", [2, null]],
    ["orad", "Oral and Maxillofacial Radiology", "ORAD 302", [null, 2]]]},
  {n: 4, sem: ["401", "402"], cr: [18, 18], courses: [
    ["omed", "Oral Medicine", "OMED 401 · 402", [1, 1]], ["ortho", "Orthodontics", "ORTHO 401 · 402", [2, 2]],
    ["removable4", "Removable Prosthodontics", "RPROTH 401 · 402", [2, 2]],
    ["fixed4", "Fixed Prosthodontics", "FPROTH 401 · 402", [2, 2]],
    ["operative4", "Operative Dentistry", "OPDENT 401 · 402", [2, 2]],
    ["endo", "Technology of Endodontics", "ENDO 401 · 402", [2, 2]],
    ["orad4", "Oral and Maxillofacial Radiology", "ORAD 401", [2, null]],
    ["odiag", "Oral Diagnosis", "ODIAG 401 · 402", [2, 2]],
    ["osurg", "Oral and Maxillofacial Surgery", "OSURG 401 · 402", [3, 3]],
    ["codent", "Community Dentistry", "CODENT 402", [null, 2]]]},
  {n: 5, sem: ["501", "502"], cr: [21, 23], courses: [
    ["omed5", "Oral Medicine", "OMED 501 · 502", [2, 2]], ["perio", "Periodontics", "PERIO 501 · 502", [3, 3]],
    ["pedo", "Pediatric Dentistry", "PEDO 501 · 502", [2, 2]],
    ["osurg5", "Oral and Maxillofacial Surgery", "OSURG 501 · 502", [3, 3]],
    ["removable5", "Removable Prosthodontics", "RPROTH 501 · 502", [3, 3]], ["fixed5", "Fixed Prosthodontics", "FPROTH 501 · 502", [3, 3]],
    ["operative5", "Operative Dentistry", "OPDENT 501 · 502", [3, 3]], ["endo5", "Endodontics", "ENDO 501 · 502", [2, 2]],
    ["imp", "Basics of Implantology", "IMP 502", [null, 2]]]}
];
// Rows that are not study courses in this hub (no question bank is planned for them).
window.NO_BANK = {elec1: 1, ureq: 1};
// The plan's elective list (page 7) and the Year 2 university electives it names. [name, code, credit hours]
window.ELECTIVES = [
  ["Introduction to Medical and Dental Laser Applications I", "LAZ 1E", 2], ["Dental Photography", "DPH 1E", 2],
  ["Medical Ethics", "METH 1E", 1], ["Entrepreneurship and Project Management", "EPMAG 1E", 1],
  ["First Aid and Emergency", "FIRS 301E", 3], ["Activity", "ACT E", 2],
  ["Quality Control and Clinic Management", "QUACC 1E", 1]
];
window.UNI_ELECTIVES = ["Principles of Management", "Body Language", "Communication Skills", "Behavioral Psychology", "Scientific Thinking"];
// One colour and a two letter mark per live course.
window.COURSE_STYLE = {
  micro:     {c: "#1B7A58", k: "Mi"},
  patho:     {c: "#A3273A", k: "Pa"},
  physio:    {c: "#3A4FB0", k: "Ph"},
  oralbio:   {c: "#9A6A0E", k: "Ob"},
  fixed:     {c: "#1F7A8C", k: "Fp"},
  removable: {c: "#A83E74", k: "Rp"},
  operative: {c: "#B8531A", k: "Op"},
  hdent:     {c: "#2E6FA8", k: "Hd"},
  gchem:     {c: "#7A4FB0", k: "Ch"},
  phys:      {c: "#3B6E8F", k: "Py"},
  biol:      {c: "#4E8A2E", k: "Bi"},
  ganat:     {c: "#8C3B2E", k: "An"},
  gphys1:    {c: "#4A5BC4", k: "Gp"},
  bichem:    {c: "#B0472E", k: "Bc"},
  hist:      {c: "#A2457E", k: "Hi"},
  ucomp:     {c: "#4B5866", k: "Cs"},
  uengl:     {c: "#2F7D7A", k: "En"},
  uarab:     {c: "#6B5B2E", k: "Ar"},
  anat:      {c: "#7E2F45", k: "Hn"},
  dmat:      {c: "#5E7A1E", k: "Dm"},
  infec:     {c: "#1E6E8C", k: "Ic"},
  pharm:     {c: "#8C5A1E", k: "Pm"},
  opath:     {c: "#9C2F5A", k: "Mp"},
  gmed:      {c: "#2E5E9C", k: "Md"},
  gsurg:     {c: "#6E3A8C", k: "Sg"},
  apharm:    {c: "#A0662A", k: "Ap"}
};
// No exam countdown on the public hub: it serves every year. Add [course id, ISO date, time] rows to bring it back.
window.FINALS = [];
