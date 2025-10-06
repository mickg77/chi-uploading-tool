import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb'
import fs from 'fs';
import 'dotenv/config';
import { chiList } from './chi-data.js'

// Load environment variables from .env file
const chiMappingTableName = process.env.chiMappingTableName;
const scotAccountTableName = process.env.scotAccountTableName;
const eligibilityTableName = process.env.eligibilityTableName;

// Function to create a random hexadecimal string of given length
const createHex =(length) => {
    let result = '';
    const characters = 'abcdef0123456789';
    const charactersLength = characters.length;
    
    for (let i = 0; i < length; i++) {
        result += characters.charAt(Math.floor(Math.random() * charactersLength));
    }
    return result;
}

// Function to create a Scot Account ID in the format xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
const createScotAccountId =() => {
    const part1 = createHex(8);
    const part2 = createHex(4);
    const part3 = createHex(4);
    const part4 = createHex(4);
    const part5 = createHex(12);
    const scot_account_number = `${part1}-${part2}-${part3}-${part4}-${part5}`;
    return scot_account_number;
}

// Function to write CHI and Scot Account ID to a CSV file (No change needed here)
const writeToCSV = (chi, scot_account_number, filePath) => {
    
    const csvData = `${chi},${scot_account_number}\n`;

    // Write the header row if the file doesn't exist.
    if (!fs.existsSync(filePath)) {
        const header = 'CHI,scot_account_number\n';
        // Use synchronous write here to ensure header is present before appending
        fs.writeFileSync(filePath, header); 
    }

    // Append the data row to the file.
    // NOTE: Using fs.appendFileSync for simpler flow in a script like this
    try {
        fs.appendFileSync(filePath, csvData);
        //console.log('Data successfully written to output.csv');
    } catch (err) {
        console.error('Error writing to CSV file:', err);
    }
}

const checkContents = (filePath) => {
    if (fs.existsSync(filePath)) {
        const data = fs.readFileSync(filePath, 'utf8');
        console.log('File contents:', data);
    } else {
        console.log('File does not exist.');
    }   
}

// Function to create matching entries in DynamoDB tables
async function createMatchingInDynamo(chiNumber, scotAccountId){

    if (chiNumber.length !== 10) {
        console.log(`Skipping CHI: ${chiNumber}. Expected length of 10 characters, but got ${chiNumber.length}.`);
        return false;
    }

    const client = new DynamoDBClient({})
    const ddbDocClient = DynamoDBDocumentClient.from(client) 
    try{
        await ddbDocClient.send(
            new PutCommand({
                TableName: chiMappingTableName,
                // Using Item instead of Key for specifying primary key attributes in PutCommand
                Item: { CHI: chiNumber, ScotAccountId: scotAccountId }, 
                ConditionExpression: 'attribute_not_exists(CHI)',
            })
        )
        
        await ddbDocClient.send(
            new PutCommand({
                TableName: scotAccountTableName,
                Item: { CHI: chiNumber, ScotAccountId: scotAccountId },
                ConditionExpression: 'attribute_not_exists(ScotAccountId)',
            })
        )

        await ddbDocClient.send(
            new PutCommand({
            TableName: eligibilityTableName,
            Item: { ChiNumber: chiNumber },
            ConditionExpression: 'attribute_not_exists(ChiNumber)',
        })
        );
        
        // All PutCommands succeeded
        return true; 
    } catch (err) {
        if (err.name === 'ConditionalCheckFailedException') {
            console.log(`Entry with CHI ${chiNumber} or ScotAccountId ${scotAccountId} already exists. Skipping insertion.`);
            return false; // Skipped, but not a fatal error for the loop
        } else {
            console.error('FATAL ERROR inserting data into DynamoDB for CHI: ' + chiNumber + ':', err);
            return false; // Critical failure
        }
    }
}

const processAccount = async (loop,chiList) => { 
    /* in this function we want to create the chi and scot account ids, append them to a new csv file, create a new match and
    insert the CHI into the eligibility table */
    let dateTime = new Date().toISOString().replace(/[:.]/g, '-');
    dateTime = dateTime.substring(0,19);
    const filePath = 'chi_csv_files/chi-uploads'+dateTime+'.csv';

    for (let i = 0; i < loop; i++) {
        const newCHI = chiList[i].toString();
        const newScotAccountId = createScotAccountId();
        
        // AWAIT the DynamoDB operation
        const success = await createMatchingInDynamo(newCHI, newScotAccountId);

        if(success){
            // Only write to CSV if DynamoDB returned true
            writeToCSV(newCHI, newScotAccountId, filePath);
            console.log(`Created matching entry in DynamoDB and CSV for CHI: ${newCHI} and Scot Account ID: ${newScotAccountId}`);
        } else {
            console.log(`Skipping CSV write for CHI: ${newCHI} due to DynamoDB failure or conflict.`);
        }
    }
    checkContents(filePath);
}

processAccount(chiList.length,chiList);