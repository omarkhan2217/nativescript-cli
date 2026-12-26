import * as path from "path";
import * as constants from "../../constants";

export const DERIVED_DATA_RELATIVE_PATH = path.join(
	constants.BUILD_DIR,
	"DerivedData",
);

/**
 * With a workspace-relative DerivedData location, Xcode appends the workspace
 * name to it, so this matches what Xcode uses and lets CLI and Xcode builds
 * share one cache.
 */
export const getDerivedDataPath = (
	projectRoot: string,
	projectName: string,
): string => path.join(projectRoot, DERIVED_DATA_RELATIVE_PATH, projectName);

/**
 * Where a build leaves the metadata it generated, for the configuration and SDK
 * of the Xcode build that reads these paths. Release device builds are archives,
 * which have a products folder of their own.
 */
export const getMetadataDirectories = (
	projectRoot: string,
	projectName: string,
): string[] => {
	const buildPath = path.join(
		getDerivedDataPath(projectRoot, projectName),
		"Build",
	);
	const productsFolder = "$(CONFIGURATION)$(EFFECTIVE_PLATFORM_NAME)";

	return [
		path.join(buildPath, "Products", productsFolder),
		path.join(
			buildPath,
			"Intermediates.noindex",
			"ArchiveIntermediates",
			projectName,
			"BuildProductsPath",
			productsFolder,
		),
	];
};

/**
 * Lives next to the platform folder rather than in it, so regenerating
 * platforms/ios still reuses unchanged compiles; deleting platforms/ clears it.
 */
export const getCompilationCachePath = (
	platformsDir: string,
	platformName: string,
): string =>
	path.join(platformsDir, ".cache", platformName, "CompilationCache");

/**
 * Where builds put their .app/.ipa before DerivedData moved into the
 * platforms folder. CI scripts and Detox configs still point here.
 */
export const getLegacyBuildOutputPath = (
	projectRoot: string,
	buildOutputPath: string,
): string =>
	path.join(projectRoot, constants.BUILD_DIR, path.basename(buildOutputPath));

/**
 * Xcode keeps one Package.resolved per workspace: the CocoaPods workspace when
 * there is one, otherwise the project's embedded workspace.
 */
export const getPackageResolvedPaths = (
	projectRoot: string,
	projectName: string,
): string[] => [
	path.join(
		projectRoot,
		`${projectName}.xcworkspace`,
		"xcshareddata",
		"swiftpm",
		"Package.resolved",
	),
	path.join(
		projectRoot,
		`${projectName}.xcodeproj`,
		"project.xcworkspace",
		"xcshareddata",
		"swiftpm",
		"Package.resolved",
	),
];
