export default function Head({ title, sub, children }) {
  return (
    <div className="head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="bar">{children}</div>}
    </div>
  );
}
