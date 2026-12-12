import { errorPageFactory } from "{{ createImport 'libPages' }}";

export default errorPageFactory((props) => {
  return (
    <main>
      <h1>Something went wrong</h1>
      <p>{props.error.message || "Unknown error occurred"}</p>
      {props.reset ? (
        <button type="button" onClick={props.reset}>
          Try again
        </button>
      ) : null}
    </main>
  );
})
