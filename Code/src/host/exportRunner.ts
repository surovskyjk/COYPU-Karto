// Runs PDF, PNG and HTML exports from preset files for the command line interface
export async function runExportPreset(format: string, presetPath: string, outFolder: string): Promise<string[]> {
  throw new Error(`export of ${format} from ${presetPath} into ${outFolder} is not available yet`);
}
