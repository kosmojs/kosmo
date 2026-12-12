import { serve } from "{{ createImport 'libApi' 'factory' }}";
import app from "./app";

await serve(app);
