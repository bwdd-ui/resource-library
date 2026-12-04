// Abstract base class for system resource monitoring
export class ResourceMonitor {
  constructor(name) {
    this.name = name
  }

  async getInfo() {
    try {
      const rawData = await this.collectRawData()
      return await this.processData(rawData)
    } catch (error) {
      console.error(`Failed to get ${this.name} information:`, error)
      return this.createError(error)
    }
  }

  // Abstract methods to be implemented by subclasses
  async collectRawData() {
    throw new Error("collectRawData must be implemented by subclass")
  }

  processData(rawData) {
    throw new Error("processData must be implemented by subclass")
  }

  createError(error) {
    throw new Error("createError must be implemented by subclass")
  }
}
