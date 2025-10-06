# DynamoDB CHI/Account Matcher
A Node.js script to generate Scot Account IDs, create matching entries across three DynamoDB tables, and log successful pairings to a local CSV file.

## Prerequisites

* **Node.js** (v18 or higher recommended)
* **AWS CLI** configured with credentials for accessing your DynamoDB tables.
* **npm** (Node Package Manager)

## Installation and Setup

1.  Clone the repository:
    ```bash
    git clone https://github.com/mickg77/chi-upload-tool.git
    cd [your-project-folder]
    ```

2.  Install project dependencies:
    ```bash
    npm install
    ```

3.  **Create a `.env` file** in the root directory and define the following environment variables (replace with your actual table names):
    ```env
    # .env
    chiMappingTableName=YourChiMappingTable
    scotAccountTableName=YourScotAccountTable
    eligibilityTableName=YourEligibilityTable
    ```
## How to Run the Script

1.  Ensure your `chi-data.js` file contains the list of 10-digit CHI numbers you wish to process.
2.  Execute the main script using Node.js:
    ```bash
    node index.js
    ```

### Success Criteria

The script will only:
* Attempt to write to DynamoDB if the CHI number is exactly **10 characters** long.
* Write the successful CHI and Scot Account ID pairing to the **`chi-uploads[timestamp].csv`** file only after all three DynamoDB write operations have successfully completed.