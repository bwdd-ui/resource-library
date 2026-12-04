import * as fs from "fs"
import * as path from "path"

export function getFileContent(filePath) {
  const spaceYmlPath = path.join(filePath)
  if (!fs.existsSync(spaceYmlPath)) {
    return null
  }
  const spaceYml = fs.readFileSync(spaceYmlPath, "utf-8")
  return spaceYml
}
