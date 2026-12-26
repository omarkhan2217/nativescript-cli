import { hasMetadataSectionFlag } from "./embed-metadata-linker-flag";

export const METADATA_BUILD_PHASE_NAME = "NativeScript Metadata";

/**
 * The file the linker flag names. It is in the target's own folder because
 * several targets of a host can have the flag, and Xcode rejects two phases
 * that write the same file.
 */
export const LINKED_METADATA_PATH =
	"$(DERIVED_FILE_DIR)/metadata-$(CURRENT_ARCH).bin";

const SHELL_SCRIPT_PHASE = "PBXShellScriptBuildPhase";

const ARCHITECTURES = ["arm64", "x86_64"];

/**
 * Copies the first metadata file found for each architecture being built. When
 * there is none it leaves an empty file, so the host still links. The runtime
 * reads an empty section as "no metadata": only hosts that use the
 * `NativeScriptSDK` package product have a default to fall back to.
 */
const COPY_METADATA_SCRIPT = `# Added by "ns embed", which overwrites changes made here.
for arch in $ARCHS; do
  metadata=/dev/null
  index=0
  while [ "$index" -lt "$SCRIPT_INPUT_FILE_COUNT" ]; do
    eval 'candidate=$SCRIPT_INPUT_FILE_'"$index"
    if [ "\${candidate##*/}" = "metadata-$arch.bin" ] && [ -s "$candidate" ]; then
      metadata=$candidate
      break
    fi
    index=$((index + 1))
  done
  if [ "$metadata" = /dev/null ]; then
    echo "warning: No NativeScript metadata for $CONFIGURATION$EFFECTIVE_PLATFORM_NAME ($arch). Build the NativeScript project for it with 'ns build', then build this project again."
  fi
  # Copying an unchanged file would link the app again.
  linked="$DERIVED_FILE_DIR/metadata-$arch.bin"
  if ! cmp -s "$metadata" "$linked"; then
    mkdir -p "$DERIVED_FILE_DIR" && cp "$metadata" "$linked" || exit 1
  fi
done
`;

/**
 * Gives every target that has the metadata linker flag a build phase that puts
 * the metadata file in place. The directories are searched in order.
 */
export function setMetadataBuildPhase(
	project: any,
	metadataDirectories: string[],
): void {
	const settings = {
		// Declared because Xcode's script sandbox blocks all other files.
		inputPaths: metadataFiles(metadataDirectories),
		outputPaths: metadataFiles(["$(DERIVED_FILE_DIR)"]),
		shellScript: JSON.stringify(COPY_METADATA_SCRIPT),
	};

	const { firstProject } = project.getFirstProject();
	const targets = project.pbxNativeTargetSection() || {};
	for (const key of Object.keys(targets)) {
		if (/_comment$/.test(key)) {
			continue;
		}

		const { buildConfigurationList, buildPhases } = targets[key];
		if (
			!linksMetadata(project, buildConfigurationList) &&
			// Targets inherit the flag when the project sets the product name.
			!linksMetadata(project, firstProject.buildConfigurationList)
		) {
			continue;
		}

		const existing = buildPhases.find(
			(phase: any) => phase.comment === METADATA_BUILD_PHASE_NAME,
		);
		if (existing) {
			Object.assign(
				project.hash.project.objects[SHELL_SCRIPT_PHASE][existing.value],
				settings,
			);
			continue;
		}

		const { buildPhase } = project.addBuildPhase(
			[],
			SHELL_SCRIPT_PHASE,
			METADATA_BUILD_PHASE_NAME,
			key,
			{ shellPath: "/bin/sh", shellScript: "" },
		);
		Object.assign(buildPhase, settings);
		// A new phase is added last, but the linker needs the file.
		buildPhases.unshift(buildPhases.pop());
	}
}

function metadataFiles(directories: string[]): string[] {
	return directories.flatMap((directory) =>
		ARCHITECTURES.map((arch) =>
			JSON.stringify(`${directory}/metadata-${arch}.bin`),
		),
	);
}

function linksMetadata(project: any, configurationList: string): boolean {
	const { buildConfigurations } =
		project.pbxXCConfigurationList()[configurationList];
	const configurations = project.pbxXCBuildConfigurationSection();

	return buildConfigurations.some(({ value }: { value: string }) =>
		hasMetadataSectionFlag(configurations[value]),
	);
}
