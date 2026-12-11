import { PAGE_INFO_FRAGMENT } from "./fragments";

const MONEY_V2 = /* GraphQL */ `
  amount
  currencyCode
`;

const ADDRESS_FIELDS = /* GraphQL */ `
  id
  firstName
  lastName
  name
  company
  address1
  address2
  city
  province
  provinceCode
  zip
  country
  countryCodeV2
  phone
`;

export const CUSTOMERS_LIST_QUERY = /* GraphQL */ `
  ${PAGE_INFO_FRAGMENT}
  query CustomersList(
    $first: Int
    $last: Int
    $after: String
    $before: String
    $query: String
    $sortKey: CustomerSortKeys
    $reverse: Boolean
  ) {
    customers(
      first: $first
      last: $last
      after: $after
      before: $before
      query: $query
      sortKey: $sortKey
      reverse: $reverse
    ) {
      pageInfo { ...PageInfoFields }
      nodes {
        id
        displayName
        firstName
        lastName
        email
        phone
        state
        tags
        numberOfOrders
        createdAt
        updatedAt
        amountSpent { ${MONEY_V2} }
        emailMarketingConsent {
          marketingState
          marketingOptInLevel
          consentUpdatedAt
        }
        smsMarketingConsent {
          marketingState
          marketingOptInLevel
          consentUpdatedAt
        }
        defaultAddress {
          city
          province
          provinceCode
          country
          countryCodeV2
        }
      }
    }
  }
`;

export const CUSTOMER_DETAIL_QUERY = /* GraphQL */ `
  query CustomerDetail($id: ID!) {
    customer(id: $id) {
      id
      displayName
      firstName
      lastName
      email
      phone
      note
      tags
      state
      locale
      verifiedEmail
      taxExempt
      createdAt
      updatedAt
      numberOfOrders
      amountSpent { ${MONEY_V2} }
      emailMarketingConsent {
        marketingState
        marketingOptInLevel
        consentUpdatedAt
      }
      smsMarketingConsent {
        marketingState
        marketingOptInLevel
        consentUpdatedAt
        consentCollectedFrom
      }
      defaultAddress { ${ADDRESS_FIELDS} }
      addresses { ${ADDRESS_FIELDS} }
    }
  }
`;

export const CUSTOMER_ORDERS_QUERY = /* GraphQL */ `
  ${PAGE_INFO_FRAGMENT}
  query CustomerOrders($query: String!, $first: Int, $after: String) {
    orders(first: $first, after: $after, query: $query, sortKey: CREATED_AT, reverse: true) {
      pageInfo { ...PageInfoFields }
      nodes {
        id
        name
        createdAt
        displayFinancialStatus
        displayFulfillmentStatus
        currentSubtotalLineItemsQuantity
        currentTotalPriceSet {
          shopMoney { ${MONEY_V2} }
        }
      }
    }
  }
`;

const CUSTOMER_SUMMARY_FIELDS = /* GraphQL */ `
  id
  displayName
  firstName
  lastName
  email
  phone
  note
  tags
  state
  updatedAt
`;

export const CUSTOMER_CREATE_MUTATION = /* GraphQL */ `
  mutation CustomerCreate($input: CustomerInput!) {
    customerCreate(input: $input) {
      customer {
        ${CUSTOMER_SUMMARY_FIELDS}
      }
      userErrors { field message }
    }
  }
`;

export const CUSTOMER_UPDATE_MUTATION = /* GraphQL */ `
  mutation CustomerUpdate($input: CustomerInput!) {
    customerUpdate(input: $input) {
      customer {
        ${CUSTOMER_SUMMARY_FIELDS}
      }
      userErrors { field message }
    }
  }
`;

export const CUSTOMER_DELETE_MUTATION = /* GraphQL */ `
  mutation CustomerDelete($id: ID!) {
    customerDelete(input: { id: $id }) {
      deletedCustomerId
      shop { id }
      userErrors { field message }
    }
  }
`;

export const CUSTOMER_EMAIL_MARKETING_CONSENT_UPDATE_MUTATION = /* GraphQL */ `
  mutation CustomerEmailMarketingConsentUpdate($input: CustomerEmailMarketingConsentUpdateInput!) {
    customerEmailMarketingConsentUpdate(input: $input) {
      customer {
        id
        emailMarketingConsent {
          marketingState
          marketingOptInLevel
          consentUpdatedAt
        }
      }
      userErrors { field message }
    }
  }
`;

export const CUSTOMER_SMS_MARKETING_CONSENT_UPDATE_MUTATION = /* GraphQL */ `
  mutation CustomerSmsMarketingConsentUpdate($input: CustomerSmsMarketingConsentUpdateInput!) {
    customerSmsMarketingConsentUpdate(input: $input) {
      customer {
        id
        smsMarketingConsent {
          marketingState
          marketingOptInLevel
          consentUpdatedAt
        }
      }
      userErrors { field message }
    }
  }
`;

export const CUSTOMER_ADDRESS_CREATE_MUTATION = /* GraphQL */ `
  mutation CustomerAddressCreate($customerId: ID!, $address: MailingAddressInput!) {
    customerAddressCreate(customerId: $customerId, address: $address) {
      address { ${ADDRESS_FIELDS} }
      userErrors { field message }
    }
  }
`;

export const CUSTOMER_ADDRESS_UPDATE_MUTATION = /* GraphQL */ `
  mutation CustomerAddressUpdate($addressId: ID!, $address: MailingAddressInput!) {
    customerAddressUpdate(addressId: $addressId, address: $address) {
      address { ${ADDRESS_FIELDS} }
      userErrors { field message }
    }
  }
`;

export const CUSTOMER_ADDRESS_DELETE_MUTATION = /* GraphQL */ `
  mutation CustomerAddressDelete($id: ID!) {
    customerAddressDelete(id: $id) {
      deletedCustomerAddressId
      userErrors { field message }
    }
  }
`;

export const CUSTOMER_ADDRESS_SET_DEFAULT_MUTATION = /* GraphQL */ `
  mutation CustomerAddressSetDefault($customerId: ID!, $addressId: ID!) {
    customerDefaultAddressUpdate(customerId: $customerId, addressId: $addressId) {
      customer {
        id
        defaultAddress { ${ADDRESS_FIELDS} }
      }
      userErrors { field message }
    }
  }
`;
